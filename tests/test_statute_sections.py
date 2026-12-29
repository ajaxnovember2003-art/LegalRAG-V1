"""
Checks the section catalog against the source PDFs in data/documents.

Run from the repository root:  python -m unittest discover tests
"""

import re
import unittest

import pymupdf

from src.statute_service import DOCUMENTS_DIR, statute_service

SECTION_COUNTS = {"bns-2023": 358, "bnss-2023": 531, "bsa-2023": 170}

# (section, title, opening words, first page), read from the PDFs.
SPOT_CHECKS = {
    "bns-2023": [
        ("1", "Short title, commencement, and application", "1. (1) This Act may be called the Bharatiya Nyaya Sanhita", 74),
        ("19", "Act likely to cause harm, but done without criminal intent, and to prevent other harm.", "19. Nothing is an offence merely by reason", 88),
        ("63", "Rape.", "63. A man is said to commit “rape” if he", 107),
        ("103", "Punishment for murder.", "103. (1) Whoever commits murder shall be punished", 125),
        ("303", "Theft.", "303. (1) Whoever, intending to take dishonestly", 197),
        ("356", "Defamation", "356. (1) Whoever, by words either spoken", 232),
        ("358", "Repeal and savings.", "358. (1) The Indian Penal Code is hereby repealed.", 236),
    ],
    "bnss-2023": [
        ("1", "Short title, extent and commencement.", "1. (1) This Act may be called the Bharatiya Nagarik Suraksha", 1),
        ("35", "When police may arrest without warrant.", "35. (1) Any police officer may without an order from a Magistrate", 13),
        ("173", "Information in cognizable cases.", "173. (1) Every information relating to the commission", 52),
        ("359", "Compounding of offences.", "359. (1) The offences punishable under the sections", 108),
        ("401", "Order to release on probation of good conduct or after admonition.", "401. (1) When any person not under twenty-one", 124),
        ("480", "When bail may be taken in case of non-bailable offence.", "480. (1) When any person accused of", 144),
        ("531", "Repeal and savings.", "531. (1) The Code of Criminal Procedure, 1973 is hereby repealed.", 156),
    ],
    "bsa-2023": [
        ("1", "Short title, application and commencement.", "1. (1) This Act may be called the Bharatiya Sakshya Adhiniyam", 1),
        ("5", "Facts which are occasion, cause or effect of facts in issue or relevant facts.", "5. Facts which are the occasion", 4),
        ("15", "Admission defined.", "15. An admission is a statement", 9),
        ("63", "Admissibility of electronic records.", "63. (1) Notwithstanding anything contained in this Adhiniyam", 22),
        ("170", "Repeal and savings.", "170. (1) The Indian Evidence Act, 1872 is hereby repealed.", 45),
    ],
}

# The BNS PDF words these titles differently in its contents list than in the Act.
CONTENTS_DIFFER = {
    7: "Sentence may be",
    269: "Failure by person released on bail or bond",
}


def squash(text):
    return re.sub(r"\s+", "", text)


def pages_of(section):
    pages = [int(n) for n in re.findall(r"\d+", section["gazette_page"])]
    return pages[0], pages[-1]


class SectionCatalogTest(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.pages = {}
        for spec in statute_service.statutes:
            with pymupdf.open(DOCUMENTS_DIR / spec["source_pdf"]) as pdf:
                cls.pages[spec["code"]] = [page.get_text() for page in pdf]

    def sections(self, code):
        return statute_service.sections_by_statute[code]

    def test_every_section_appears_once_in_order(self):
        for code, count in SECTION_COUNTS.items():
            with self.subTest(code):
                self.assertEqual(statute_service.get_missing_sections(code), [])
                self.assertEqual(
                    [s["section_number"] for s in self.sections(code)],
                    [str(n) for n in range(1, count + 1)],
                )

    def test_titles_and_text_are_in_the_source(self):
        for code in SECTION_COUNTS:
            for s in self.sections(code):
                with self.subTest(code, section=s["section_number"]):
                    first, last = pages_of(s)
                    source = squash("".join(self.pages[code][max(first - 2, 0):last]))
                    self.assertIn(squash(s["title"]), source)
                    text = s["full_chunk_text"]
                    self.assertTrue(text.startswith(f"{s['section_number']}."))
                    self.assertIn(squash(text)[:40], source)
                    # A chapter heading or the next title left behind would end differently.
                    self.assertRegex(text, r"[.;:][”\"’]?$")

    def test_bns_titles_match_the_contents_list(self):
        contents = " ".join(self.pages["bns-2023"][1:23])
        contents = re.sub(r"\s+", " ", contents)
        position = 0
        for s in self.sections("bns-2023"):
            number = int(s["section_number"])
            entry = re.compile(rf"(?<!\d){number}\. ").search(contents, position)
            with self.subTest(section=number):
                self.assertIsNotNone(entry)
                position = entry.end()
                expected = CONTENTS_DIFFER.get(number, s["title"])
                letters = re.sub(r"[^a-z0-9]", "", expected.lower())
                listed = re.sub(r"[^a-z0-9]", "", contents[position:position + 400].lower())
                self.assertTrue(listed.startswith(letters), contents[position:position + 120])

    def test_spot_checks(self):
        for code, checks in SPOT_CHECKS.items():
            for number, title, opening, page in checks:
                with self.subTest(code, section=number):
                    section = statute_service.get_section_detail(code, number)
                    self.assertEqual(section["title"], title)
                    self.assertTrue(section["full_chunk_text"].startswith(opening), section["full_chunk_text"][:80])
                    self.assertEqual(pages_of(section)[0], page)

    def test_title_lookup_does_not_borrow_from_another_act(self):
        self.assertEqual(statute_service.get_section_title("BNSS", "303"),
                         statute_service.get_section_detail("bnss-2023", "303")["title"])
        self.assertIsNone(statute_service.get_section_title("BSA", "303"))


if __name__ == "__main__":
    unittest.main()
