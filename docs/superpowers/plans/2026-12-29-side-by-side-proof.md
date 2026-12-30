# Side-by-Side Proof Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a viva panel click any citation or quote in an answer and see the exact law beside it, with every failed check shown as plainly as a pass.

**Architecture:** The backend cuts out each section's full text, compares quotes with it, and returns the answer with proof links already inserted (`[Section 103](#proof-0)`), plus a list describing each link. The page renders those links as buttons that open a proof pane. The page has no citation rules of its own.

**Tech Stack:** Python 3.12, FastAPI, unittest; React 19, Tailwind v4, react-markdown, react-router 7.

**Spec:** `docs/superpowers/specs/2026-12-29-side-by-side-proof-design.md`

## Global Constraints

- No new dependencies. Keep the current look.
- "Exact quote found" is allowed; "verified" and "proven" are not. No tick on anything unchecked.
- Checks use no AI. `src/verifier.py` alone decides what is a citation or quote.
- Side by side from 1024px; below that the Act opens in the existing `Modal` and never by itself.
- Text at least 12px, no sideways scrolling at 375px, reduced motion respected, status always in words as well as colour.
- Quotes under four words get no mark. "Illustrative examples" are skipped.
- Run Python from the repo root with `C:/Users/ABHIJITH ARUN/anaconda3/envs/ai-lab/python.exe` (`$PY` below), `PYTHONPATH="$PWD" PYTHONIOENCODING=utf-8`; add `HF_HUB_OFFLINE=1 TRANSFORMERS_OFFLINE=1` when models load.
- Commit on `fix/demo-readiness`. Do not push or merge. Leave `legalrag-fixes-v2.patch` out of every commit.

## Found while testing the approach on six live answers

- Quotes must be compared on letters and digits only: the BSA PDF loses spaces ("thisAdhiniyam").
- BNSS and BSA pages put margin headings in the middle of sentences, so a genuine quote of BSA 63(1) does not match continuously. **This adds one status to the spec, `gap`:** amber, "words match, but the source has extra text in between". It is never counted as a match, because an answer that drops the word "not" looks the same.
- "sub-section (2) of section 70" causes a false "Check claim: 2 not in source".
- "section 65 and sub-section (2) of section 70 of the BNS" is credited to BNSS 65.

## Review Focus

1. A stray, unclosed quotation mark: later quotes in other paragraphs are still checked correctly (Task 2).
2. Clicking two citations quickly: the pane shows the last one clicked, never a late reply for the first (Task 3).
3. A new question while the pane is open: the old section disappears immediately (Task 3).
4. A quoted passage containing its own quoted words, such as `“act”`: treated as one quote (Task 2).
5. An answer with no verification data (AI unavailable): the page still renders, with no proof buttons (Task 4).

## Files

| File | Responsibility |
|---|---|
| `src/statute_service.py` | adds `section_text` and `may_include_next` to every section |
| `src/quote_check.py` (new) | finds a quote inside a text; knows nothing about answers |
| `src/verifier.py` | finds citations and quotes in the answer, inserts proof links |
| `src/api.py` | passes the new fields through |
| `frontend/src/components/ProofPane.jsx` (new) | loads and shows one section, highlighted |
| `frontend/src/components/Markdown.jsx` | turns `#proof-N` links into buttons |
| `frontend/src/App.jsx`, `Sidebar.jsx` | two-column layout, pane state, sidebar folding |
| `frontend/src/components/AnswerCard.jsx`, `LoadingState.jsx` | counts, states, removals |
| `frontend/src/pages/Home.jsx` | deleted: an outdated copy of the workspace, used only for unknown URLs |
| `tests/test_regressions.py` | all new Python tests |

---

### Task 1: Full section text

**Files:**
- Modify: `src/statute_service.py` (`_load_all_sections`), `frontend/src/pages/Document.jsx:780,798`
- Test: `tests/test_regressions.py`

**Interfaces:**
- Produces: every section dict, and so `GET /api/statutes/{code}/sections/{number}`, gains `section_text: str` and `may_include_next: bool`.

- [ ] **Step 1: Write the failing tests**

```python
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
```

Add `import re` to the test file.

- [ ] **Step 2: Run and see them fail**

Run: `"$PY" -m unittest tests.test_regressions.SectionText`
Expected: ERROR, `KeyError: 'section_text'`

- [ ] **Step 3: Implement in `src/statute_service.py`**

After the numeric sort in `_load_all_sections`, call `self._add_section_text(code, chunks, spec["total_enacted_sections"])`. These steps were tested on all 989 sections, and their order matters:

1. Join the whole passages from the section's `chunk_id` to the next listed section's `chunk_id` (for the last section, to the end of the file). When joining `a` and `b`, drop the longest start of `b`, at least 4 characters, that `a` already ends with; otherwise join with a space.
2. Cut the start at the section's `excerpt` (without its trailing "…"). Cutting before joining repeats text.
3. Cut the end at the next section's first 80 excerpt characters, searching from position 1. For the last section, cut at `THE\s*(?:FIRST\s*)?SCHEDULE|—{4,}`.
4. Replace page furniture with a space, then collapse whitespace: `(?:Sec\. 1\]\s*|\d+\s+)?THE GAZETTE OF INDIA EXTRAORDINARY\s*(?:\[Part II\s*—|\d+)?|_{5,}`.
5. Remove a dangling next-section number at the end, unless the word before it is "section" (BSA 62).
6. BNS only, not the last section: remove the next heading (`_bns_heading`), then anything after the last `. ” " ’ )`.

`may_include_next` is true when the next number is at most `total_enacted_sections` and is not listed.

- [ ] **Step 4: Run and see them pass**

Run: `"$PY" -m unittest discover tests`
Expected: `OK`, 22 tests

- [ ] **Step 5: Use it in the directory pop-up**

In `Document.jsx`, replace both uses of `inspectSection.full_chunk_text || inspectSection.excerpt` with `inspectSection.section_text`. Under the text, when `may_include_next` is true, show: "This extract may run into the next section."

Run: `npm --prefix frontend run build`
Expected: exit 0

- [ ] **Step 6: Commit** — `Show each section's full text from its own beginning`

---

### Task 2: Quote check and proof links

**Files:**
- Create: `src/quote_check.py`
- Modify: `src/verifier.py`, `src/api.py` (`VerificationDetails`, `query_legal_rag`)
- Test: `tests/test_regressions.py`

**Interfaces:**
- Consumes: `section_text` (Task 1).
- Produces: `find_quote(quote: str, text: str) -> Optional[Tuple[str, List[Tuple[int, int]]]]`, where the kind is `"exact"` or `"gap"` and the ranges are character positions in `text`.
- Produces: `verify_answer(...)` and the API's `verification` gain:
  - `annotated_answer: str`, the answer with proof links inserted;
  - `proofs: List[ProofItem]`; the link `#proof-N` refers to `proofs[N]`.
  - `ProofItem`: `kind` ("section" | "quote"), `status`, `label: str`, `statute_code`, `statute_short`, `section_num` (each optional), `ranges: List[Tuple[int, int]]` (positions in `section_text`).

| kind | status | label |
|---|---|---|
| section | `found` | `Section found in sources` |
| section | `not_retrieved` | `not in retrieved sources` |
| quote | `found` | `exact quote found` |
| quote | `elsewhere` | `exact quote found, but in Section {n} {short}` |
| quote | `gap` | `words match, but the source has extra text in between` |
| quote | `not_found` | `quote not found` |

- [ ] **Step 1: Write the failing tests for `find_quote`**

```python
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
```

- [ ] **Step 2: Run and see them fail**

Run: `"$PY" -m unittest tests.test_regressions.FindQuote`
Expected: ImportError for `src.quote_check`

- [ ] **Step 3: Create `src/quote_check.py`** (tested on live answers, so copy it as is)

```python
"""Find a quotation in a source text, ignoring only case, spacing and punctuation."""
import re
from typing import List, Optional, Tuple

MAX_GAP = 600    # letters of PDF margin text allowed inside a "gap" match
MIN_PIECE = 20   # each side of a gap must be long enough not to match by chance


def _squash(text: str) -> Tuple[str, List[int]]:
    """Letters and digits only, with the position each one came from."""
    index = [i for i, c in enumerate(text) if c.isalnum()]
    return "".join(text[i].lower()[0] for i in index), index


def find_quote(quote: str, text: str) -> Optional[Tuple[str, List[Tuple[int, int]]]]:
    """("exact" or "gap", ranges in text), or None. An ellipsis splits the quote into ordered parts."""
    source, index = _squash(text)
    kind, ranges, pos = "exact", [], 0

    def add(start, end):
        ranges.append((index[start], index[end - 1] + 1))

    for part in re.split(r"\.{3}|…|\[[^\]]*\]", quote):
        part = _squash(part)[0]
        if not part:
            continue
        start = source.find(part, pos)
        if start >= 0:
            pos = start + len(part)
            add(start, pos)
            continue
        low, high = 0, len(part)  # longest beginning of the part that the source contains
        while low < high:
            mid = (low + high + 1) // 2
            low, high = (mid, high) if source.find(part[:mid], pos) >= 0 else (low, mid - 1)
        rest = part[low:]
        if low < MIN_PIECE or len(rest) < MIN_PIECE:
            return None
        start = source.find(part[:low], pos)
        after = source.find(rest, start + low, start + low + MAX_GAP + len(rest))
        if after < 0:
            return None
        add(start, start + low)
        pos = after + len(rest)
        add(after, pos)
        kind = "gap"
    return (kind, ranges) if ranges else None
```

- [ ] **Step 4: Run and see them pass**

Run: `"$PY" -m unittest tests.test_regressions.FindQuote`
Expected: `OK`

- [ ] **Step 5: Write the failing tests for proof links**

```python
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
```

- [ ] **Step 6: Run and see them fail**

Run: `"$PY" -m unittest tests.test_regressions.ProofLinks`
Expected: `KeyError: 'proofs'`

- [ ] **Step 7: Implement in `src/verifier.py`**

- `_citation_spans(text: str) -> List[Tuple[int, int, Optional[str], str]]`: ordered `(start, end, act, number)`. The span is "Section 103(1)" for a single section and just the number for each entry after "Sections". A citation with no Act takes the Act of the next citation in the same sentence, if that one names one. Rebuild `_all_citations` on top of it so there is one reader.
- `_link_proofs(answer: str, context_chunks: List[Dict]) -> Tuple[str, List[Dict]]`: returns `annotated_answer` and `proofs`, numbered in reading order.
  - **Sections:** skip headings, citations inside quotes, and repealed Acts. If the Act is not named, use the only Act that this answer names with that number; otherwise add no link. `found` means `find_section_in_chunks` returns a passage.
  - **Quotes:** work paragraph by paragraph (split on blank lines) with `"([^"]+)"|“([^”]+)”`. A blockquote with no quotation marks counts as one quote, linked at its end. The link goes straight after the closing mark.
  - **Matching:** first the quote must be found in the retrieved passages of one Act (join consecutive `chunk_id`s and clean them as in Task 1; share those helpers rather than copying them). Then locate it in a section: sections cited in the same paragraph first, else those in the nearest earlier paragraph with a citation, then any other listed section held in the retrieved passages. For BNS, search `title + ". " + section_text`, because answers often quote the heading, then convert the ranges back to `section_text` and drop any part inside the title.
  - `elsewhere` applies only when the section found is not among the cited ones used above. A quote found in the passages but in no listed section is `found` with no section.
- `unmatched_figures`: also remove `sub-?sections?\s*\(?\d+\)?(?:\s*(?:,|and|or|to)\s*\(?\d+\)?)*` before collecting figures.
- Labels: "Corpus Evidence Insufficient (Correct Abstention)" becomes "The retrieved passages do not answer this question"; "confirmed in official gazette chunks" becomes "found in the retrieved passages"; "high-relevance chunks" becomes "passages".

In `src/api.py`, add `ProofItem` as described above, plus `annotated_answer: str` and `proofs: List[ProofItem]` on `VerificationDetails`.

- [ ] **Step 8: Run everything**

Run in parallel: `"$PY" -m unittest discover tests` and `"$PY" src/evaluate_legal_rag.py`
Expected: `OK`, 35 tests; `Passed Queries: 12/12`

- [ ] **Step 9: Commit** — `Check quotes word for word and link claims to their sections`

---

### Task 3: Proof pane beside the answer

**Files:**
- Create: `frontend/src/components/ProofPane.jsx`
- Modify: `frontend/src/components/Markdown.jsx`, `AnswerCard.jsx`, `Sidebar.jsx`, `frontend/src/App.jsx`
- Delete: `frontend/src/pages/Home.jsx`

**Interfaces:**
- Consumes: `verification.annotated_answer`, `verification.proofs` (Task 2); `getSectionDetail(statuteCode, sectionNumber)` from `services/api.js`; `Modal`.
- Produces:
  - `<ProofPane proof={ProofItem} onClose={() => void} />`
  - `<Markdown proofs={ProofItem[]} onOpenProof={(proof) => void}>`; both props optional
  - `<AnswerCard onOpenProof={(proof) => void} />`, in addition to its current props
  - `<Sidebar compact={boolean} />`

- [ ] **Step 1: Proof buttons in `Markdown.jsx`**

Override `a` in ReactMarkdown's `components`. For `#proof-N` with a matching proof, render `<button type="button">` that calls `onOpenProof(proof)`. Gold for `found`, amber for every other status. For a section whose status is not `found`, add its `label` after the text. A proof without a `section_num` renders as text, not a button. Other links are unchanged.

`AnswerCard` splits `verification?.annotated_answer ?? answer` into its cards, and passes `proofs` and `onOpenProof` to every `Markdown`. Copy buttons keep using `answer`, so no `#proof` links reach the clipboard.

- [ ] **Step 2: `ProofPane.jsx`**

- Loads the section when `proof` changes. Ignores a reply that is no longer for the current proof (cancel flag in the effect cleanup).
- Header: Act and section, title, page, and a close button labelled "Close the Act".
- Status line: `proof.label`, in words. For `not_retrieved`: "This section was not in the passages used for this answer. It is shown from the directory for comparison."
- Body: `section_text`, with `proof.ranges` wrapped in `<mark>`; the first `<mark>` is scrolled into view, otherwise the pane goes to the top.
- Notes when they apply: `may_include_next` → "This extract may run into the next section."; BNSS and BSA → "Margin headings from the PDF can appear inside the text."
- Footer: "Source: {source_file}" and a link "Open in directory" to `/statutes/{code}/section-{number}`.
- A 404 shows "This section is not in the directory." Any other failure shows an error with a Retry button.

- [ ] **Step 3: Layout in `App.jsx`**

- State `openProof`. A `useIsWide()` hook in the same file watches `matchMedia('(min-width: 1024px)')`.
- When a new result arrives: on wide screens open the first section proof with status `found`; otherwise `null`. Always `null` when `degraded`, when `is_abstention`, or while `loading`.
- Wide with a proof open: two equal columns, each `h-[calc(100vh-5rem)] overflow-y-auto` (print: automatic height, visible overflow). `position: sticky` does not work here because `<main>` has its own overflow. The workspace drops its `max-w-5xl` limit while the pane is open.
- Narrow with a proof open: `<Modal onClose>` around the same `ProofPane`.
- Closing returns focus to the button that opened it. `Modal` already does this; on wide screens, remember `document.activeElement` when opening. If the pane opened by itself, leave focus alone.
- The route `path="*"` becomes `<Navigate to="/" replace />`. Delete `Home.jsx` and its import.

- [ ] **Step 4: Fold the sidebar**

`Sidebar` takes `compact` and runs `setCollapsed(compact)` in an effect on `[compact]`, so the user can still reopen it. `App` passes `compact={isWide && Boolean(openProof)}`.

- [ ] **Step 5: Build, then check in the running app at 1366x768**

Run: `npm --prefix frontend run build`
Expected: exit 0

Ask "What is the punishment for murder under Section 103 of BNS 2023?" and confirm:
1. The pane opens by itself, starting "103. (1) Whoever commits murder". The sidebar is folded.
2. Clicking an "exact quote found" button highlights those words and brings them into view.
3. Clicking two section buttons in quick succession leaves the second one showing.
4. Tab reaches the proof buttons, Enter opens one, and closing returns focus to it.
5. Asking a new question removes the old section at once.

At 375x812: nothing opens by itself, a tap opens the Act on top, Esc closes it, and `document.documentElement.scrollWidth - innerWidth` is 0.

- [ ] **Step 6: Commit** — `Open the cited law beside the answer`

---

### Task 4: Honest answer page

**Files:**
- Modify: `frontend/src/components/AnswerCard.jsx`, `LoadingState.jsx`, `frontend/src/App.jsx`, `frontend/src/pages/Research.jsx`, `README.md`

**Interfaces:**
- Consumes: `proofs` (Task 2) and `onOpenProof` (Task 3).

- [ ] **Step 1: Summary counts**

In the existing audit bar show "{supported} of {total} sections found" and, when there are quotes, "{found} of {all} quotes match". Only status `found` counts as a match. Beside them, in amber, list each citation whose `status_label` starts with "Check claim", with its section.

Clicking a card in the citations strip calls `onOpenProof` with that section's proof, so it opens the pane instead of the old viewer. Make the card a real button.

- [ ] **Step 2: Refusals**

When `is_abstention`, show only the summary card under the heading "The retrieved passages do not answer this question". Put the other parts, which repeat the same sentence, in a closed `<details>` labelled "Full response". Show no counts and no citations strip.

- [ ] **Step 3: Remove and simplify**

- Remove the "Report Issue" button, form, state and `handleReportSubmit`. Change the thumbs-down message to "Thanks for the feedback".
- `LoadingState`: remove the four steps and their timer. Keep the question, spinner and seconds, with the text "Searching the Acts and writing an answer. This usually takes 10 to 20 seconds." Keep the ticking seconds outside the `aria-live` region.
- In `App.jsx`, wrap `EvidencePanel`, `RetrievalTrace` and `SourcesPanel` in a closed `<details>` labelled "How this answer was found".
- Remove imports that are no longer used.

- [ ] **Step 4: Describe the new check**

In the "Citation Check" part of `Research.jsx` and the "Citation Check" row of `README.md`, add: "Quotations are compared word for word with the retrieved text. An exact quote can still be misinterpreted."

- [ ] **Step 5: Check in the running app, at 1366x768 and 375x812**

| Question | Expected |
|---|---|
| Punishment for murder under Section 103 BNS | counts shown; pane opens on 103 |
| Procedure for zero FIR under BNSS | pane opens on BNSS 173 |
| Is electronic evidence admissible under Section 63 of BSA? | any quote of 63(1) with margin text is amber, not matched |
| What is the GST rate on restaurant food? | one refusal message; pane closed |
| What is Section 999 of BNS 2023? | refusal; no tick or gold button anywhere |

AI wording varies, so judge the behaviour, not the exact text. For the AI-unavailable case, start the backend with `GEMINI_API_KEY=invalid` set for that run only (check the variable name in `src/generator.py`; do not edit `.env`). Expect the red notice, raw passages, no proof buttons and a closed pane.

Also confirm that no text is under 12px and that there are no new console errors.

- [ ] **Step 6: Run all checks once more**

Run in parallel: unit tests, benchmark, frontend build.
Expected: `OK`, 35 tests; 12/12; exit 0

- [ ] **Step 7: Commit** — `Show failed checks plainly and remove fake progress and reporting`
