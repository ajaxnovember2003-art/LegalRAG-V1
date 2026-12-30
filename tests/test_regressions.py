"""Run from the project root, after building the index: python -m unittest discover tests"""
import re
import unittest
from unittest.mock import MagicMock, patch

import src.api as api
from src.context_builder import ContextBuilder
from src.generator import AnswerGenerator
from src.pipeline import Cognivault
from src.query_understanding import analyze_legal_query
from src.quote_check import find_quote
from src.reranker import Reranker
from src.retriever import HybridRetriever
from src.section_indexer import section_indexer
from src.statute_service import statute_service
from src.verifier import extract_citations, verify_answer

QUESTION = "Explain Section 103 of BNS 2023."
MURDER = section_indexer.get_exact_section_chunks("BNS", "103")
FIR = section_indexer.get_exact_section_chunks("BNSS", "173")


class StatuteDirectory(unittest.TestCase):
    def test_bns_sections_come_from_the_act_not_the_contents_pages(self):
        for number, title in {
            "45": "Abetment of a thing",
            "103": "Punishment for murder",
            "303": "Theft",
            "318": "Cheating",
            "356": "Defamation",
        }.items():
            section = statute_service.get_section_detail("bns-2023", number)
            self.assertEqual(section["title"], title)
            self.assertTrue(section["excerpt"].startswith(f"{number}. "))
        numbers = [int(s["section_number"]) for s in statute_service.sections_by_statute["bns-2023"]]
        self.assertEqual(numbers, list(range(1, 359)))


class DirectorySearch(unittest.TestCase):
    def search(self, query, **kwargs):
        return statute_service.search_sections("all", query, **kwargs)

    def found(self, query):
        return [(s["statute_code"], s["section_number"]) for s in self.search(query)["sections"]]

    def test_section_references_and_everyday_names(self):
        for query, expected in {
            "2(28)": [("bns-2023", "2"), ("bnss-2023", "2"), ("bsa-2023", "2")],
            "Section 103 of the BNS": [("bns-2023", "103")],
            "BNSS 173": [("bnss-2023", "173")],
            "anticipatory bail": [("bnss-2023", "482")],
            "zero FIR": [("bnss-2023", "173")],
            "999": [],
        }.items():
            self.assertEqual(self.found(query), expected, query)

    def test_title_matches_come_before_text_matches(self):
        self.assertEqual(self.found("murder")[:2], [("bns-2023", "101"), ("bns-2023", "103")])

    def test_pages_cover_every_section_once(self):
        total = self.search("")["total"]
        pages = [self.search("", limit=60, offset=o)["sections"] for o in range(0, total, 60)]
        seen = {(s["statute_code"], s["section_number"]) for page in pages for s in page}
        self.assertEqual((len(seen), sum(map(len, pages))), (total, total))


class LetteredSections(unittest.TestCase):
    def test_lettered_sections_map_to_the_right_new_section(self):
        for query, expected in {
            "What is the punishment under Section 304B of IPC?": ("BNS", "80"),
            "What is Section 124A of IPC?": ("BNS", "152"),
            "Explain IPC 124A": ("BNS", "152"),
            "Section 65B of the Indian Evidence Act": ("BSA", "63"),
            "Section 302 IPC": ("BNS", "103"),
            "Section 114A of the Indian Evidence Act": ("BSA", "120"),
        }.items():
            result = analyze_legal_query(query)
            self.assertEqual((result.target_act, result.target_section), expected, query)


class FirLookup(unittest.TestCase):
    def test_fir_questions_look_up_section_173_without_naming_it(self):
        for query, expected in {
            "What is the procedure for zero FIR under BNSS 2023?": True,
            "How do I file an FIR?": True,
            "When is the first appeal heard under BNSS?": False,
            "Punishment for filing a false FIR under BNS": False,
        }.items():
            result = analyze_legal_query(query)
            looks_up_173 = result.is_exact_section and (result.target_act, result.target_section) == ("BNSS", "173")
            self.assertEqual(looks_up_173, expected, query)


class Verification(unittest.TestCase):
    def status(self, answer, chunks=MURDER, question=QUESTION):
        return verify_answer(question, answer, chunks)["overall_status"]

    def test_wrong_act_is_not_reported_as_found(self):
        self.assertEqual(self.status("Section 103 of BNSS governs murder."), "UNSUPPORTED_CORPUS")
        self.assertEqual(
            self.status("Section 173 covers information.", FIR, "Explain Section 173 of BNS"),
            "CONFLICTING_EVIDENCE",
        )

    def test_subsections_are_not_read_as_sections(self):
        text = "Section 103 of BNS (Sub-section 1), sub section 2 and Sub-sections 3 and 4."
        self.assertEqual(extract_citations(text), [("BNS", "103")])

    def test_best_status_never_claims_the_answer_is_verified(self):
        result = verify_answer(QUESTION, "Section 103 of BNS says murder is not an offence.", MURDER)
        self.assertIn("claims not verified", result["overall_label"])

    def test_correct_answer_naming_a_repealed_section_is_not_flagged(self):
        for answer in (
            "Section 103 of BNS replaces Section 302 of IPC.",
            "**Section 103** of the BNS replaces Section 302 of the Indian Penal Code, 1860.",
            "BNS Section 103 corresponds to IPC Section 302.",
        ):
            self.assertEqual(self.status(answer), "VERIFIED_STATUTORY_TEXT", answer)

    def test_page_chunk_and_exception_numbers_are_not_legal_claims(self):
        # Lines from a correct live Gemini answer that used to be flagged.
        answer = (
            "* **Section 102, BNS:** Covers culpable homicide of an unintended person [*Chunk 131*].\n"
            "1. **Section 103 (1) & (2):** Gazette Location: Pages 125–126 | Chunk Identifier: 131\n"
            "* Exceptions 2–5 apply before Section 103 of BNS [*Chunks 130, 131*]."
        )
        self.assertEqual(self.status(answer), "VERIFIED_STATUTORY_TEXT")

    def test_wordings_from_live_answers_are_not_flagged(self):
        theft = [section_indexer.get_chunk("BNS2023.pdf", i) for i in (244, 245, 248)]
        for answer, chunks in (
            ("### ANSWER SUMMARY\nSection 103 of BNS punishes murder with death.\n"
             "### ILLUSTRATIVE EXAMPLES & APPLICATION\nA group of six kills Z; Section 103(2) of BNS applies.\n", MURDER),
            ("Section 303(2) of BNS: theft under five thousand rupees is punished with community service.", theft),
            ("### ANSWER SUMMARY\nSection 303 of BNS punishes theft.\n"
             "### LIMITATIONS\nINSUFFICIENT EVIDENCE: the text of Section 379 of the repealed IPC is absent.", theft),
            ("Section 103 of BNS replaces the Indian Penal Code provision, Section 302 (murder).", MURDER),
        ):
            self.assertEqual(self.status(answer, chunks), "VERIFIED_STATUTORY_TEXT", answer)

    def test_abstention_in_the_summary_is_recognised(self):
        answer = "### ANSWER SUMMARY\nINSUFFICIENT EVIDENCE: the excerpts do not cover this.\n### LIMITATIONS\nNone."
        self.assertEqual(self.status(answer), "INSUFFICIENT_EVIDENCE")

    def test_wrong_punishment_is_still_flagged(self):
        self.assertEqual(
            self.status("Section 103 of BNS: murder is punished with 45 years."), "PARTIALLY_SUPPORTED"
        )

    def test_cross_reference_keeps_its_own_act(self):
        chunk = section_indexer.get_chunk("BNS2023.pdf", 69)
        citation = verify_answer("Explain Section 5 of BNS", "See Section 474 of the BNSS.", [chunk])["citations"][0]
        self.assertEqual((citation["statute_code"], citation["status"]), ("bnss-2023", "VERIFIED_STATUTORY_TEXT"))

    def test_every_section_in_a_list_is_checked(self):
        result = verify_answer(QUESTION, "Sections 103, 303 and 999 of BNS apply.", MURDER)
        self.assertEqual(result["cited_sections"], ["103", "303", "999"])
        self.assertEqual(result["overall_status"], "UNSUPPORTED_CORPUS")


class GeminiFailure(unittest.TestCase):
    def test_failure_is_reported_all_the_way_to_the_api(self):
        generator = AnswerGenerator.__new__(AnswerGenerator)
        generator.models_to_try = ["any-model"]
        generator.client = MagicMock()
        generator.client.models.generate_content.side_effect = RuntimeError("API key not valid")
        answer, degraded = generator.generate("Who won the cricket?", MURDER)
        self.assertTrue(degraded)
        self.assertIn("has not been answered", answer)

        pipeline = MagicMock()
        pipeline.answer.return_value = (answer, MURDER, degraded)
        with patch.object(api, "pipeline_instance", pipeline):
            response = api.query_legal_rag(api.QueryRequest(question="Who won the cricket?"))
        self.assertTrue(response.degraded)
        self.assertIsNone(response.verification)

    def test_slow_gemini_stops_within_the_time_budget(self):
        generator = AnswerGenerator.__new__(AnswerGenerator)
        generator.models_to_try = ["a", "b", "c"]
        generator.client = MagicMock()
        call = generator.client.models.generate_content
        call.side_effect = RuntimeError("503 UNAVAILABLE")
        with patch("time.sleep"), patch("time.monotonic", side_effect=[0] + [40 * n for n in range(20)]):
            self.assertTrue(generator.generate("q", MURDER)[1])
        self.assertEqual(call.call_count, 2)

    def test_success_is_not_degraded(self):
        generator = AnswerGenerator.__new__(AnswerGenerator)
        generator.models_to_try = ["any-model"]
        generator.client = MagicMock()
        generator.client.models.generate_content.return_value.text = "Answer"
        self.assertEqual(generator.generate("q", MURDER), ("Answer", False))


class SectionText(unittest.TestCase):
    def text(self, code, number):
        return statute_service.get_section_detail(code, number)["section_text"]

    def test_text_starts_and_ends_with_the_section(self):
        for code, number, ending in [
            ("bns-2023", "103", "and shall also be liable to fine."),   # not the heading of 104
            ("bns-2023", "61", "with fine or with both."),              # not "Of attempt"
            ("bns-2023", "358", "with regard to the effect of the repeal."),  # last section, no website footer
            ("bnss-2023", "173", "may make an application to the Magistrate."),  # spans several passages
            ("bsa-2023", "62", "section 63."),                           # its own words, not the next number
        ]:
            text = self.text(code, number)
            self.assertTrue(text.startswith(f"{number}."), (code, number))
            self.assertTrue(text.endswith(ending), (code, number, text[-80:]))

    def test_every_section_has_clean_text(self):
        for code, sections in statute_service.sections_by_statute.items():
            for s in sections:
                text = s["section_text"]
                self.assertTrue(text.startswith(f"{s['section_number']}."), (code, s["section_number"]))
                self.assertNotIn("GAZETTE OF INDIA EXTRAORDINARY", text)
                self.assertNotIn("_____", text)
                long = re.findall(r"[^.]{90,}\.", text)
                self.assertEqual(len(long), len(set(long)), (code, s["section_number"]))
        for code in ("bnss-2023", "bsa-2023"):
            last = statute_service.sections_by_statute[code][-1]["section_text"]
            self.assertNotRegex(last, r"THE\s*(FIRST\s*)?SCHEDULE")

    def test_missing_next_section_is_flagged(self):
        flagged = {
            code: sum(s["may_include_next"] for s in sections)
            for code, sections in statute_service.sections_by_statute.items()
        }
        self.assertEqual(flagged, {"bns-2023": 0, "bnss-2023": 46, "bsa-2023": 16})


class FindQuote(unittest.TestCase):
    TEXT = statute_service.get_section_detail("bns-2023", "103")["section_text"]

    def kind(self, quote, text=None):
        found = find_quote(quote, text or self.TEXT)
        return found and found[0]

    def test_harmless_differences_still_match(self):
        self.assertEqual(self.kind("WHOEVER commits   *murder* shall be\n> punished"), "exact")
        self.assertEqual(self.kind("Whoever commits murder ... shall also be liable to fine"), "exact")
        self.assertEqual(self.kind("Nothing in this Adhiniyam shall", "Nothing in thisAdhiniyam shall apply"), "exact")

    def test_altered_words_never_match(self):
        self.assertIsNone(self.kind("shall not be punished with death or imprisonment for life"))
        self.assertIsNone(self.kind("shall also be liable to fine ... Whoever commits murder"))  # wrong order

    def test_dropped_words_are_a_gap_not_a_match(self):
        source = "The certificate submitted by the party shall not be accepted as evidence in any proceeding."
        self.assertEqual(self.kind(source.replace(" not", ""), source), "gap")

    def test_ranges_point_at_the_quoted_words(self):
        _, [(start, end)] = find_quote("any other similar ground", self.TEXT)
        self.assertEqual(self.TEXT[start:end], "any other similar ground")


class ProofLinks(unittest.TestCase):
    def proofs(self, answer, chunks=MURDER, kind="quote"):
        result = verify_answer(QUESTION, answer, chunks)
        return [p for p in result["proofs"] if p["kind"] == kind]

    def test_links_are_inserted_without_changing_the_answer(self):
        answer = 'Under **Section 103(1)** of BNS, "Whoever commits murder shall be punished with death".'
        result = verify_answer(QUESTION, answer, MURDER)
        self.assertEqual(
            result["annotated_answer"],
            'Under **[Section 103(1)](#proof-0)** of BNS, "Whoever commits murder shall be '
            'punished with death" [exact quote found](#proof-1).',
        )
        section, quote = result["proofs"]
        self.assertEqual((section["status"], section["statute_code"], section["section_num"]), ("found", "bns-2023", "103"))
        self.assertEqual((quote["status"], quote["section_num"]), ("found", "103"))

    def test_quote_statuses(self):
        for answer, status in {
            'Section 103 of BNS: "Whoever commits murder shall be fined only".': "not_found",
            'Section 104 of BNS says "Whoever commits murder shall be punished with death".': "elsewhere",
        }.items():
            self.assertEqual([p["status"] for p in self.proofs(answer)], [status], answer)

    def test_quotes_that_get_no_mark(self):
        self.assertEqual(self.proofs('Section 103 of BNS covers "murder" and "liable to fine".'), [])
        self.assertEqual(
            self.proofs('### ILLUSTRATIVE EXAMPLES & APPLICATION\nA says "I will do this tomorrow night".'), [])

    def test_blockquote_without_quotation_marks_is_checked_once(self):
        answer = "Section 103 of BNS:\n> (1) Whoever commits murder shall be punished with death\n> or imprisonment for life"
        self.assertEqual([p["status"] for p in self.proofs(answer)], ["found"])

    def test_stray_and_nested_quotation_marks(self):
        good = 'Section 103 of BNS: "Whoever commits murder shall be punished with death".'
        self.assertEqual([p["status"] for p in self.proofs(f'A stray " mark here.\n\n{good}')], ["found"])
        section_2 = section_indexer.get_exact_section_chunks("BNS", "2")
        nested = 'Section 2 of BNS: "(1) “act” denotes as well a series of acts as a single act".'
        self.assertEqual([p["status"] for p in self.proofs(nested, section_2)], ["found"])

    def test_section_not_retrieved(self):
        [proof] = self.proofs("Section 303 of BNS covers theft.", kind="section")
        self.assertEqual((proof["status"], proof["section_num"]), ("not_retrieved", "303"))

    def test_sections_in_one_phrase_share_the_named_act(self):
        text = "an offence under Section 65 and sub-section (2) of Section 70 of the BNS"
        self.assertEqual(extract_citations(text), [("BNS", "65"), ("BNS", "70")])

    def test_a_section_with_no_clear_act_gets_no_link(self):
        answer = "Section 103 of BNS applies. Section 103 of BNSS differs. See Section 103."
        self.assertEqual(verify_answer(QUESTION, answer, MURDER)["annotated_answer"].count("](#proof-"), 2)

    def test_subsection_numbers_are_not_missing_figures(self):
        result = verify_answer(QUESTION, "Under sub-section (7) of Section 103 of BNS, murder is punished.", MURDER)
        self.assertNotIn("Check claim", result["citations"][0]["status_label"])

    def test_a_section_only_named_in_a_passage_is_not_shown_as_retrieved(self):
        passage = {**FIR[0], "text": "an offence under section 65, section 66 or section 124 of the BNS"}
        [proof] = self.proofs("It covers Section 65 (BNS).", [passage], "section")
        self.assertEqual((proof["status"], proof["statute_code"], proof["section_num"]), ("mentioned", "bns-2023", "65"))

    def test_a_section_without_its_act_uses_the_only_act_in_play(self):
        quote = '"Whoever commits murder shall be punished with death"'
        for question, answer in [
            (QUESTION, f"Section 482 of BNSS is separate.\n\nSection 103 says {quote}."),
            ("How is murder punished?", f"The BNS governs this. Section 103 says {quote}."),
        ]:
            proofs = verify_answer(question, answer, MURDER)["proofs"][-2:]
            self.assertEqual([(p["status"], p["statute_code"]) for p in proofs], [("found", "bns-2023")] * 2, answer)

    def test_quote_near_an_ambiguous_section_is_not_called_misplaced(self):
        answer = 'Section 5 of BNSS and Section 6 of BNS differ. Section 103: "Whoever commits murder shall be punished with death".'
        self.assertEqual([p["status"] for p in self.proofs(answer)], ["found"])

    def test_sections_of_other_laws_get_no_link(self):
        answer = (
            "Section 103 of BNS applies.\n\nSection 302 was the murder section in the IPC.\n\n"
            "Section 79A and Section 6 of the General Clauses Act, 1897 are different laws."
        )
        self.assertEqual([p["section_num"] for p in self.proofs(answer, kind="section")], ["103"])

    def test_comma_separated_sections_share_the_named_act(self):
        text = "section 64, section 69, section 79 or section 124 of the Bharatiya Nyaya Sanhita, 2023"
        self.assertEqual(extract_citations(text), [("BNS", n) for n in ("64", "69", "79", "124")])

    def test_each_bare_section_uses_the_act_named_in_its_own_sentence(self):
        arrest = section_indexer.get_exact_section_chunks("BNSS", "35")
        result = verify_answer(
            "Can police arrest for murder?",
            "Under BNS, Section 103 applies. Under BNSS, Section 35 applies.", MURDER + arrest)
        self.assertEqual(
            [(p["statute_code"], p["status"]) for p in result["proofs"]], [("bns-2023", "found"), ("bnss-2023", "found")])
        self.assertEqual((result["supported_sections_count"], result["total_cited_sections"]), (2, 2))
        result = verify_answer(
            "What happens after a murder is reported to the police?",
            'Under the BNSS, Section 173(1) covers "Every information relating to the commission of a cognizable offence".',
            MURDER + FIR)
        self.assertEqual([p["status"] for p in result["proofs"]], ["found", "found"])

    def test_an_act_named_for_other_sections_does_not_carry_over(self):
        for answer in (
            "For an offence under Section 65 of the Bharatiya Nyaya Sanhita, 2023 (BNS), Section 173 applies.",
            "It covers women under specified sections of the Bharatiya Nyaya Sanhita, 2023 (BNS), and Section 173(2) adds a copy.",
        ):
            proofs = verify_answer("Explain zero FIR under BNSS 2023", answer, FIR)["proofs"]
            self.assertEqual((proofs[-1]["statute_code"], proofs[-1]["status"]), ("bnss-2023", "found"), answer)

    def test_a_section_whose_act_is_unclear_is_left_unlinked(self):
        answer = "The BNSS sets the procedure. Section 103 is the punishment."
        self.assertEqual(verify_answer("Explain BNS murder.", answer, MURDER)["proofs"], [])

    def test_headings_and_source_lines_count_as_the_quotes_citation(self):
        quote = '"Whoever commits murder shall be punished with death"'
        for answer in (
            f"Section 101 of BNS defines murder.\n\n#### Section 103 BNS\n{quote}",
            f"Section 101 of BNS defines murder.\n\n#### Section 103 BNS\n\n{quote}",
            f"Section 101 of BNS defines murder.\n\n> {quote}\n\n— Section 103(1) of BNS",
        ):
            self.assertEqual([p["status"] for p in self.proofs(answer, kind="quote")], ["found"], answer)
        swapped = f'- Section 101 of BNS: {quote}\n- Section 103 of BNS: murder'
        self.assertEqual([p["status"] for p in self.proofs(swapped, kind="quote")], ["elsewhere"])

    def test_an_ellipsis_cannot_join_two_sections_into_one_exact_quote(self):
        first = section_indexer.get_exact_section_chunks("BNS", "101")[0]
        chunks = [
            c for c in section_indexer.chunks
            if c["source"] == first["source"] and 0 <= c["chunk_id"] - first["chunk_id"] < 7
        ]
        joined = (
            '"Whoever commits murder ... shall be punished with imprisonment of either description '
            'for a term which may extend to two years"'
        )
        self.assertNotIn("found", [p["status"] for p in self.proofs(joined, chunks, "quote")])

    def test_hyphenated_number_words_match_digits(self):
        passage = {**FIR[0], "text": "173. (1) The report shall be forwarded within twenty-four hours."}
        result = verify_answer(
            "Explain Section 173 of BNSS", "Section 173 of BNSS requires it within 24 hours, that is twenty\u2010four hours.", [passage])
        self.assertNotIn("Check claim", result["citations"][0]["status_label"])
        result = verify_answer(
            "Explain Section 173 of BNSS", "Section 173 of BNSS requires it within 20 hours.", [passage])
        self.assertIn("Check claim", result["citations"][0]["status_label"])

    def test_the_ai_is_told_which_section_a_continued_passage_belongs_to(self):
        generator = AnswerGenerator.__new__(AnswerGenerator)
        passages = [section_indexer.get_chunk("BNS2023.pdf", i) for i in (248, 131)]
        prompt = generator.build_prompt("What is the punishment for theft under BNS?", passages)
        self.assertIn("Content:\n[Section 303 continues here]\nIf A takes the property dishonestly", prompt)
        self.assertIn("Content:\n[Section 101 continues here]\n", prompt)
        prompt = generator.build_prompt("Theft?", [section_indexer.get_chunk("BNS2023.pdf", 244)])
        self.assertNotIn("[Section 303 continues here]\n", prompt)

    def test_a_passage_that_may_belong_to_an_unlisted_section_says_so(self):
        # The directory lists BNSS 42 and 44 but not 43, whose text this passage opens with.
        generator = AnswerGenerator.__new__(AnswerGenerator)
        passage = [section_indexer.get_chunk(FIR[0]["source"], 37)]
        self.assertIn("[Section 42-43 continues here]\n", generator.build_prompt("Arrest?", passage))
        result = verify_answer("Arrest under BNSS?", "Section 42 of BNSS allows it.", passage)
        self.assertNotEqual(result["proofs"][0]["status"], "found")

    def test_a_continued_passage_supports_its_section_and_not_its_id(self):
        passage = [section_indexer.get_chunk("BNS2023.pdf", 248)]
        quote = '"Whoever commits theft shall be punished with imprisonment of either description"'
        result = verify_answer("Punishment for theft under BNS?", f"Section 303(2) of BNS says {quote}.", passage)
        self.assertEqual([p["status"] for p in result["proofs"]], ["found", "found"])
        self.assertEqual(result["overall_label"], "Cited sections found; claims not verified")
        result = verify_answer("Punishment for theft under BNS?", f"Section 248 of BNS says {quote}.", passage)
        self.assertEqual([p["status"] for p in result["proofs"]], ["not_retrieved", "elsewhere"])

    def test_every_number_word_up_to_nineteen_matches_digits(self):
        result = verify_answer(QUESTION, "Section 103 of BNS: consent of a person over 18 years.", MURDER)
        self.assertNotIn("Check claim", result["citations"][0]["status_label"])
        result = verify_answer(QUESTION, "Section 103 of BNS: consent of a person over 17 years.", MURDER)
        self.assertIn("Check claim", result["citations"][0]["status_label"])

    def test_a_list_after_a_single_section_word_is_read_whole(self):
        answer = (
            "Section 173 of BNSS covers an offence under section 64, 65, 66 or 124 of the BNS. "
            "The statement is recorded by a Magistrate under Section 183(6)(a)."
        )
        passages = MURDER + FIR + [section_indexer.get_chunk(FIR[0]["source"], 141)]
        result = verify_answer("Explain Section 103 of BNS and Section 173 of BNSS", answer, passages)
        self.assertEqual([c["section_num"] for c in result["citations"]], ["64", "65", "66", "124", "173", "183"])
        self.assertNotIn("Not found in retrieved sources", [c["status_label"] for c in result["citations"]])
        answer = "Under Section 103 of BNS, 5 or more persons, 2 witnesses."
        self.assertEqual([c["section_num"] for c in verify_answer(QUESTION, answer, MURDER)["citations"]], ["103"])

    def test_subsection_ranges_are_part_of_the_citation(self):
        answer = "Sections 103(1)-(2) and 173(1)–(2) have no exceptions."
        result = verify_answer("Explain Section 103 of BNS and Section 173 of BNSS", answer, MURDER + FIR)
        self.assertEqual([c["section_num"] for c in result["citations"]], ["103", "173"])
        self.assertFalse([c for c in result["citations"] if "Check claim" in c["status_label"]])

    def test_a_quote_in_a_list_belongs_to_the_line_that_introduces_it(self):
        quote = "* **Sub-section (2):** \"A copy of the information as recorded under sub-section (1) shall be given forthwith\""
        question = "Explain Section 103 of BNS and Section 173 of BNSS"
        for intro, status in {"Section 173 of BNSS": "found", "Section 103 of BNS": "elsewhere"}.items():
            answer = f"**2. FIR ({intro}):**\n* It covers women, as in Section 64 of the BNS.\n{quote}"
            passages = MURDER + FIR + [section_indexer.get_chunk(FIR[0]["source"], 141)]
            proofs = verify_answer(question, answer, passages)["proofs"]
            self.assertEqual([p["status"] for p in proofs if p["kind"] == "quote"], [status], intro)

    def test_sec_without_a_dot_is_a_citation(self):
        answer = "Section 103 of BNS is silent on reporting (Sec 173 of BNSS)."
        proofs = verify_answer(QUESTION, answer, MURDER + FIR)["proofs"]
        self.assertEqual([p["section_num"] for p in proofs], ["103", "173"])

    def test_the_apps_own_no_exceptions_line_is_not_a_quote(self):
        answer = "Section 103 of BNS:\n> No explicit statutory exceptions were found in the supplied excerpts."
        self.assertEqual(self.proofs(answer), [])

    def test_curly_quotes_inside_curly_quotes_are_checked(self):
        answer = "“the word “act” never includes an omission of any kind”"
        self.assertEqual([p["status"] for p in self.proofs(answer, kind="quote")], ["not_found"])

    def test_other_laws_do_not_swallow_or_become_sections_of_the_three_acts(self):
        for answer in (
            "Section 103 of the Sanhita replaces Section 302 of the Indian Penal Code.",
            "Section 103 of Chapter VI covers it, unlike the old Penal Code.",
        ):
            result = verify_answer(QUESTION, answer, MURDER)
            self.assertEqual((result["supported_sections_count"], result["total_cited_sections"]), (1, 1), answer)
        answer = "Under the Arms Act, Section 27 applies. NDPS Act Section 37 bars bail. See also Section 66 IT Act."
        result = verify_answer(QUESTION, answer, MURDER)
        self.assertEqual((result["proofs"], result["total_cited_sections"]), ([], 0))

    def test_altered_or_cut_words_are_not_exact_quotes(self):
        text = "Whoever, being a member of an unlawful assembly, commits murder shall be punished with 10 years"
        for quote in (
            "commits murder shall [not] be punished with",
            "lawful assembly, commits murder shall be punished",
            "commits murder shall be punish",
            "murder shall be punished with 1",
        ):
            self.assertIsNone(find_quote(quote, text), quote)
        self.assertEqual(find_quote("commits murder [...] be punished with", text)[0], "exact")
        self.assertEqual(find_quote("common object of that", "the object of thecommon object of that thing")[0], "exact")


class QuestionsAcrossActs(unittest.TestCase):
    def sections(self, question):
        """The (Act, section) pairs whose own text reaches the AI, with only the models faked."""
        retriever = HybridRetriever.__new__(HybridRetriever)
        retriever.indexer = section_indexer
        retriever.semantic_search = MagicMock(return_value=[])
        retriever.bm25_search = MagicMock(return_value=[])
        reranker = Reranker.__new__(Reranker)
        reranker.model = MagicMock()
        reranker.model.predict.side_effect = lambda pairs: [0.0] * len(pairs)
        pipeline = Cognivault.__new__(Cognivault)
        pipeline.retriever, pipeline.reranker = retriever, reranker
        pipeline.context_builder = ContextBuilder([])
        pipeline.generator = MagicMock()
        pipeline.generator.generate.return_value = ("Answer", False)
        passages = pipeline.answer(question)[1]
        return {(p["target_act"], p["target_section"]) for p in passages if p.get("exact_match")}

    def test_old_section_questions_look_up_the_new_section(self):
        for question, expected in {
            "Which section of BNS replaced Section 302 of the IPC, and what punishment does it give?": ("BNS", "103"),
            "What is the BNS equivalent of IPC 302?": ("BNS", "103"),
            "What is Section 420 IPC in BNS?": ("BNS", "318"),
            "Which BNS section replaced Section 378 of the Indian Penal Code?": ("BNS", "303"),
            "Which BNSS section replaced Section 154 of the CrPC?": ("BNSS", "173"),
        }.items():
            self.assertEqual(self.sections(question), {expected}, question)

    def test_the_ai_is_told_which_old_section_a_passage_replaced(self):
        retriever = HybridRetriever.__new__(HybridRetriever)
        retriever.indexer = section_indexer
        retriever.semantic_search = retriever.bm25_search = MagicMock(return_value=[])
        generator = AnswerGenerator.__new__(AnswerGenerator)
        for question in ("Which section of BNS replaced Section 302 of the IPC?", "Section 302 IPC"):
            self.assertIn("Replaces: IPC Section 302", generator.build_prompt(question, retriever.search(question)))
        self.assertNotIn("Replaces: IPC", generator.build_prompt(QUESTION, retriever.search(QUESTION)))

    def test_an_old_number_is_never_looked_up_in_the_new_act(self):
        self.assertEqual(self.sections("Which section of BNS replaced Section 323 of the IPC?"), set())

    def test_two_acts_in_one_question_are_both_looked_up(self):
        for question, expected in {
            "What is the punishment for murder under Section 103 of BNS, and how is an FIR registered under Section 173 of BNSS?":
                {("BNS", "103"), ("BNSS", "173")},
            "Compare Section 101 of BNS and Section 103 of BNS": {("BNS", "101"), ("BNS", "103")},
            "Explain Section 63 of BSA and Section 302 of IPC": {("BSA", "63"), ("BNS", "103")},
        }.items():
            self.assertEqual(self.sections(question), expected, question)

    def test_crime_plus_police_questions_include_the_procedure(self):
        for question, expected in {
            "What happens after a murder is reported to the police?": ("BNSS", "173"),
            "How do I file an FIR for theft?": ("BNSS", "173"),
            "Can police arrest a person for murder without a warrant?": ("BNSS", "35"),
            "Can a person accused of murder get bail?": ("BNSS", "480"),
            "What is the punishment for murder and how do police investigate it?": ("BNSS", "176"),
        }.items():
            self.assertIn(expected, self.sections(question), question)
            self.assertIn("BNS", analyze_legal_query(question).search_acts, question)

    def test_an_act_named_for_another_section_is_only_a_hint(self):
        question = "Explain Section 103 of BNS and Section 173 of BNSS"
        answer = (
            "Section 173 of BNSS covers FIRs. For Section 103 of the BNS, a woman officer records it "
            "and the statement is taken under section 183(6)(a)."
        )
        numbers = [(p["statute_code"], p["section_num"]) for p in verify_answer(question, answer, MURDER + FIR)["proofs"]]
        self.assertEqual(numbers, [("bnss-2023", "173"), ("bns-2023", "103")])

    def test_a_guessed_act_is_not_reported_as_a_mismatch(self):
        arrest = section_indexer.get_exact_section_chunks("BNSS", "35")
        result = verify_answer(
            "Can police arrest a person for murder without a warrant?", "Section 35 of BNSS allows it.", arrest)
        self.assertEqual(result["overall_label"], "Cited sections found; claims not verified")

    def test_a_section_keeps_its_act_when_another_act_is_named_in_passing(self):
        arrest = section_indexer.get_exact_section_chunks("BNSS", "35")
        answer = (
            "Section 35 of the BNSS allows arrest.\n\n"
            "The excerpts omit the Bharatiya Nyaya Sanhita, 2023, though they confirm the rule in Section 35."
        )
        proofs = verify_answer("Can police arrest for murder?", answer, arrest)["proofs"]
        self.assertEqual([p["statute_code"] for p in proofs], ["bnss-2023"] * 2)

    def test_passages_from_two_acts_say_which_act_each_is(self):
        prompt = AnswerGenerator.build_prompt(None, "How do police investigate murder?", MURDER + FIR)
        self.assertIn("Act: Bharatiya Nyaya Sanhita, 2023 (BNS)", prompt)
        self.assertIn("Act: Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)", prompt)
        self.assertNotIn("Act: Bharatiya", AnswerGenerator.build_prompt(None, "Zero FIR?", FIR))

    def test_naming_one_act_keeps_the_search_in_it(self):
        for question in ("Punishment for filing a false FIR under BNS", "What is the first punishment for theft under BNS?"):
            self.assertEqual(analyze_legal_query(question).search_acts, ["BNS"], question)
            self.assertEqual(self.sections(question), set(), question)


if __name__ == "__main__":
    unittest.main()
