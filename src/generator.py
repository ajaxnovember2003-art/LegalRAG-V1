import os
import re

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

from google import genai
from google.genai import types

from src.statute_service import statute_service
from src.verifier import get_statute_info

# The browser gives up after 120 s, so stop early enough to return the fallback.
CALL_TIMEOUT_SECONDS = 40
TOTAL_BUDGET_SECONDS = 50


class AnswerGenerator:

    def __init__(self):
        api_key = os.getenv("GEMINI_API_KEY")

        if not api_key:
            raise RuntimeError(
                "GEMINI_API_KEY is not set. Please check your .env file."
            )

        self.client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=CALL_TIMEOUT_SECONDS * 1000,
                retry_options=types.HttpRetryOptions(attempts=1),
            ),
        )

        # Primary and fallback model hierarchy
        self.preferred_model = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
        self.fallback_models = [self.preferred_model, "gemini-3.5-flash-lite", "gemini-3.5-flash", "gemini-3.8-flash"]
        # Deduplicate while preserving order
        self.models_to_try = []
        for m in self.fallback_models:
            if m not in self.models_to_try:
                self.models_to_try.append(m)

    def build_prompt(self, question, results):

        evidence_blocks = []
        # Only for mixed Acts: with one Act, naming it made answers cite sections the passage merely mentions.
        name_acts = len({result.get("source") for result in results}) > 1

        for index, result in enumerate(
            results,
            start=1
        ):

            page_start = result.get(
                "page_start",
                result.get("page")
            )

            page_end = result.get(
                "page_end",
                result.get("page")
            )

            if page_start == page_end:
                page_text = f"Page {page_start}"
            else:
                page_text = f"Pages {page_start}-{page_end}"

            source_name = result.get("source", "Unknown Source")
            act = get_statute_info(source_name)
            act_text = f"Act: {act['full_name']} ({act['short_name'].split()[0]})\n" if name_acts else ""

            opening_text = "".join(
                f"[Section {number} continues here]\n"
                for number, continued in statute_service.sections_in(result) if continued
            )
            replaced = result.get("replaces")
            replaces_text = f"Replaces: {replaced}\n" if replaced else ""

            evidence_blocks.append(
                f"""--- EVIDENCE ITEM {index} ---
{act_text}Source Document: {source_name}
PDF Location: {page_text}
Chunk Identifier: {result.get('chunk_id', 'N/A')}
{replaces_text}Content:
{opening_text}{result.get('text', '')}
"""
            )

        evidence = "\n".join(evidence_blocks)

        return f"""You are LegalRAG, an authoritative, evidence-grounded Indian statutory research system.
Your mission is to provide rigorous, objective, and traceable legal information based STRICTLY AND EXCLUSIVELY on the provided official statutory evidence.

CORE COMPLIANCE RULES:
1. Ground every statement exclusively on the supplied document evidence.
2. Under no circumstance fabricate section numbers, page references, punishments, exceptions, or definitions.
3. If the supplied evidence is insufficient to address the question completely, state clearly: "INSUFFICIENT EVIDENCE: The indexed statutory excerpts do not contain sufficient evidence to address..."
4. Distinguish clearly between exact statutory quotations and explanatory legal interpretation.
5. Distinguish current law (BNS/BNSS/BSA in force from 1 July 2024) from repealed law (IPC/CrPC/IEA).
6. You are an automated informational tool, not a legal advisor.
7. Users may use popular names the statutory text never uses. "Zero FIR" means information about a cognizable offence given at any police station "irrespective of the area where the offence is committed". If the evidence contains the provision itself, explain it; a missing popular name alone is not insufficient evidence.
8. A "Replaces:" line comes from this system's concordance table and says which repealed section the provision corresponds to. You may rely on it.
9. "[Section 303 continues here]" is added by this system, not part of the Act: the text after it belongs to Section 303 until the next numbered section begins. A range such as "42-43" means the exact number is not known. A Chunk Identifier is an internal ID, never a section number.

REQUIRED OUTPUT STRUCTURE (Use these markdown headers):

### ANSWER SUMMARY
A concise, direct 2-3 sentence executive answer to the user's question, stating the applicable Act and Section.

### STATUTORY PROVISIONS (LAW SAYS)
Detail the actual text of the provisions, definition clauses, subsections, and statutory definitions retrieved from the evidence. Quote or closely paraphrase the exact legislative language with precise Section numbers.

### LEGAL ANALYSIS & ELEMENTS
Break down the provision into understandable components, essential offence ingredients, procedural requirements, or evidentiary criteria.

### ILLUSTRATIVE EXAMPLES & APPLICATION
Provide clear hypothetical examples or application scenarios grounded in the text to illustrate how the provision operates. State clearly that examples are explanatory and not judicial precedents.

### RELATED PROVISIONS & CONCORDANCE
Identify related sections within the same enactment or corresponding provisions from the repealed acts (e.g. IPC/CrPC/IEA) if relevant and supported by evidence.

### EXCEPTIONS & QUALIFICATIONS
Detail any provisos, exceptions, or exemptions specifically mentioned in the evidence. If none exist in the supplied text, state "No explicit statutory exceptions were found in the supplied excerpts."

### LIMITATIONS & UNCERTAINTIES
State any legal ambiguities, jurisdictional boundaries, or areas where the supplied excerpts are silent or require additional statutory context.

### SOURCES & CITATIONS
List each cited statute, section, PDF page number, and chunk identifier used in your synthesis.

USER QUESTION:
{question}

OFFICIAL DOCUMENT EVIDENCE:
{evidence}

Synthesize your response strictly adhering to the specified structure:"""

    def _generate_extractive_fallback(self, results):
        """Raw retrieved passages, labelled as unanalysed, for when Gemini is unavailable."""
        if not results:
            return "### ANSWER SUMMARY\nThe AI model could not be reached and no statutory passages were retrieved."

        passages = "\n\n".join(
            f"{c.get('source')}, page {c.get('page_start', c.get('page'))}, chunk {c.get('chunk_id')}:\n"
            f"\"{c.get('text', '').strip()}\""
            for c in results[:3]
        )
        return (
            "### ANSWER SUMMARY\n"
            "The AI model could not be reached, so this question has not been answered. "
            "The closest retrieved passages are shown below; they may not be relevant.\n\n"
            f"### STATUTORY PROVISIONS (RETRIEVED TEXT)\n{passages}"
        )

    def generate(self, question, results):
        """Return (answer, degraded); degraded means no model produced the answer."""

        import time

        prompt = self.build_prompt(
            question,
            results
        )

        last_error = None
        deadline = time.monotonic() + TOTAL_BUDGET_SECONDS

        # Iterate through models with retry and backoff
        for model_name in self.models_to_try:
            for attempt in range(1, 3):  # up to 2 attempts per model
                if time.monotonic() > deadline:
                    break
                try:
                    response = self.client.models.generate_content(
                        model=model_name,
                        contents=prompt
                    )
                    if response and response.text:
                        return response.text, False
                except Exception as e:
                    last_error = e
                    err_str = str(e).lower()
                    is_transient = (
                        "503" in err_str
                        or "unavailable" in err_str
                        or "429" in err_str
                        or "high demand" in err_str
                        or "rate limit" in err_str
                        or "quota" in err_str
                    )

                    print(f"[Generator] {model_name} attempt {attempt} failed: {e}")

                    if is_transient and attempt < 2:
                        time.sleep(1.5 * attempt)
                    else:
                        break  # move to next fallback model

        # If all LLM models encounter temporary capacity issues, provide extractive fallback
        print(f"[Generator] All LLM models unavailable. Engaging Extractive Statutory Grounding. Error: {last_error}")
        return self._generate_extractive_fallback(results), True


