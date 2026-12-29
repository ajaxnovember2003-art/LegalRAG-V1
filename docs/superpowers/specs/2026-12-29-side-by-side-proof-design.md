# Side-by-side proof: design

Status: approved on 2026-12-29. The "extra text in between" case was added while planning. Points marked **(my call)** were proposed by Claude, not requested.

## Why

The viva panel is the audience. A panel member should be able to pick any claim in an answer, see the law it rests on within seconds, and see that the app admits what it cannot support.

## Goals

1. Clicking a section citation in an answer opens that section of the Act beside the answer.
2. Every quotation in an answer is compared, word for word, with the law, and marked with the result.
3. The Act's text starts at the section itself, not in the middle of an earlier one.
4. Unsupported citations, unmatched quotes and refusals are as easy to see as successes.

## Non-goals

- A public-friendly redesign, new colours or a new visual theme (waits).
- Showing the original PDF page image.
- Live progress streaming from the backend.
- Finding the sections still missing from the directory, or changing retrieval or the AI model.

## Anti-goals

- Wording that claims more than was checked. "Exact quote found" is allowed; "verified" and "proven" are not.
- A tick on something that was not checked.
- Hiding a failed check to make the demo look better.

## What the panel sees

    +-----------------------------------+----------------------------------+
    | What is the punishment for murder?| BNS 2023 · Section 103     [x]   |
    |                                   | Punishment for murder · p. 125   |
    | Murder is punished with death or  | 103. (1) Whoever commits murder  |
    | imprisonment for life             | shall be punished with death or  |
    | [Section 103 BNS]                 | imprisonment for life...         |
    |                                   | (2) When a group of five or more |
    | "any other similar ground"        | ...language, personal belief or  |
    | [exact quote found]               | ##any other similar ground## ... |
    |                                   |                                  |
    | 4 of 4 sections found             | Source: BNS2023.pdf              |
    | 3 of 3 quotes match               | Open in directory                |
    +-----------------------------------+----------------------------------+

### Beside the answer

- Clicking a citation opens its section at the top. Clicking a quote opens the section containing it, with those words highlighted and scrolled into view.
- On wide screens the pane opens by itself on the first supported citation, so the proof is visible before anyone clicks. **(my call)**
- The answer and the Act scroll separately. The history sidebar collapses while the pane is open. **(my call)**
- Side by side needs at least 1024px, which covers a 1366px laptop or projector. **(my call)**
- On smaller screens, including phones, the Act opens on top of the answer in the existing `Modal`. It never opens by itself there.
- Keyboard: citations and quotes are real buttons. Closing returns focus to the one that opened it. Status is always given in words as well as colour.

### States

| Situation | In the answer | In the pane |
|---|---|---|
| Section retrieved | normal citation button | the section |
| Section not retrieved | amber, "not in retrieved sources" | says so; if the directory has the section, shows it with that warning |
| Quote matches | "exact quote found" | words highlighted |
| Quote does not match | amber, "quote not found" | says so; nothing highlighted |
| Quote's words are all there, but the source has other words in between (usually PDF margin headings) | amber, "words match, but the source has extra text in between"; not counted as a match | both parts highlighted |
| Quote matches a different section from the one cited | amber, names the section it was found in | that section |
| Figure not in the source | existing "Check claim" warning, moved next to the summary counts | the cited section |
| The app declines to answer | one plain statement that the passages do not answer the question | stays closed |
| AI unavailable | existing red notice | stays closed; raw passages shown as now |
| Next section missing from the directory | normal | note: "This extract may run into the next section" |
| Section text fails to load | normal | error with a Retry button |

### Removed or simplified

- "Report Issue": it says the report was logged but saves nothing. Pull request 1 can bring back a working version.
- Timed loading steps: replaced with one honest message and the seconds elapsed. **(my call)**
- The evidence, retrieval and sources panels stay, folded under "How this answer was found". **(my call)**

## Constraints

- Keep React, Tailwind, FastAPI and the current look. No new dependencies.
- Text at least 12px, no sideways scrolling at 375px, reduced motion respected.
- The backend's citation reader (`src/verifier.py`) is the only thing that decides what counts as a citation or quote. The page must not have its own competing rules, or the buttons and the counts could disagree.
- The checks use no AI and must add no noticeable delay.

## How it works

### Full section text (`src/statute_service.py`)

- Section detail gains `section_text`: from the section's number to just before the next listed section, joined across stored passages with their repeated overlap removed. In BNS the next section's heading comes before its number and must be trimmed too.
- It gains `may_include_next`, true when the Act has a next section but the directory does not list it. This applies to 62 sections today (BNSS 46, BSA 16).
- The last listed section of an Act ends at the end of that Act's operative text, not in later tables or schedules.
- The directory pop-up uses `section_text` as well, which fixes its wrong starting point.

### Quote check (`src/verifier.py`)

- Checks text in double quotation marks and Markdown blockquotes, of four words or more. Shorter quotes are usually defined terms and get no mark.
- Skips the "Illustrative examples" part, which is invented by design.
- Compares letters and digits only, so case, spacing, punctuation and Markdown emphasis do not matter. An ellipsis splits a quote into parts that must all appear, in order. Any other difference is a mismatch.
- Looks in the section cited nearby first, then in the other retrieved passages. It never searches unretrieved law, because the claim is that the answer came from what was retrieved.
- Returns each quote with its status and the Act and section where it was found.

### Page

- Citation and quote buttons are added while rendering Markdown, from the backend's results.
- If a section number is ambiguous between Acts and the answer does not name one, it stays plain text.
- One pane component serves both layouts: beside the answer, or inside `Modal`.

## Approaches considered

1. **Side by side (chosen).** Claim and law are visible together, which reads best on a projector. Most layout work; phones need an overlay.
2. Open in place. Simplest and good on phones, but long sections push the answer apart.
3. Law first. Most prominent source, but the direct answer is harder to find and the AI prompt must change.

## Done when

- Tests cover section boundaries (BNS 103 starts at "103." and stops before the heading of 104), a section spanning several passages, a missing next section, and the last section.
- Tests cover quotes that match, are altered by one word, use an ellipsis, come from another section, or are too short.
- Existing regression tests, the 12 benchmark questions and the frontend build still pass.
- Checked in the running app at 1366px and 375px, by mouse and by keyboard, with four questions:
  1. Punishment for murder under Section 103 BNS: citations and quotes open correctly.
  2. Zero FIR: opens BNSS 173.
  3. Something outside the three Acts: a clear refusal, and the pane stays closed.
  4. A section that does not exist, such as Section 999 BNS: no tick anywhere.

## Known limits

- An exact quote can still be misinterpreted by the AI. The page must not suggest otherwise.
- `BNS2023.pdf` is a compiled copy, not the official Gazette PDF, so "exact quote" means exact against that file. Replace it with the official PDF before the viva.

## Left to the builder

Component names, how buttons are inserted into Markdown, exact column widths, and spacing.
