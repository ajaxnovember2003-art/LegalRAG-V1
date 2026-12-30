# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- Primary: the viva panel for a final-year project, one to three people gathered around a laptop, judging whether each answer is really grounded in the law.
- Secondary: anyone researching India's 2023 criminal laws, including law students.

## Product Purpose
LegalRAG answers questions about the Bharatiya Nyaya Sanhita (BNS), Bharatiya Nagarik Suraksha Sanhita (BNSS) and Bharatiya Sakshya Adhiniyam (BSA). Success means an examiner can check any claim in an answer against the Act without leaving the screen.

## Positioning
Each quotation is compared word for word with the retrieved text of the Act, and the Act opens beside the answer with those words highlighted. Failed checks are shown as plainly as passed ones.

## Operating Context
- Shown live on a laptop, up close. Live answers take about 10 to 15 seconds, and longer when Gemini is busy.
- Must also work on a phone.

## Capabilities and Constraints
- Workspace: ask a question, read the answer, open any citation or quote in the Act, copy, print, save, reopen past questions, see how the answer was found.
- Statutes directory: browse and search listed sections of all three Acts.
- How it works page, legal notice, and states for loading, error, refusal and AI unavailable.
- Every feature and page must be kept. Look, layout and wording may change.
- React 19, Vite, Tailwind v4. No login. History and saved questions live in the browser.
- The checks do not prove that a statement is correct, and the interface must never claim they do.
- Some BNSS and BSA sections are missing from the directory. 37 old sections can be converted to new ones.

## Brand Commitments
- Name: LegalRAG.

## Evidence on Hand
- Real Act text, real answers and real check results from the running app.
- No users, testimonials, accuracy figures or awards to cite.

## Product Principles
- Every claim is checkable, and the check is one click away.
- Say what is known, what was not found and what was not checked.
- The text of the law outranks the text of the AI.
- Not legal advice.
