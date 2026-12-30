"""
LegalRAG Citation and Grounding Verification Engine

Performs multi-step legal verification across retrieved source evidence,
statutory validity, section existence, act consistency, operative text checks,
and claim grounding.
"""

import re
from typing import Any, Dict, List, Optional, Tuple
from src.query_understanding import analyze_legal_query, QueryAnalysis
from src.quote_check import find_quote
from src.statute_service import clean_passage, join_passages, statute_service


STATUTE_CANONICAL = {
    "BNS2023.pdf": {
        "code": "bns-2023",
        "short_name": "BNS 2023",
        "full_name": "Bharatiya Nyaya Sanhita, 2023",
        "act_number": "Act No. 45 of 2023",
        "gazette_date": "25 December 2023",
        "effective_date": "1 July 2024",
    },
    "250884_2_english_01042024.pdf": {
        "code": "bnss-2023",
        "short_name": "BNSS 2023",
        "full_name": "Bharatiya Nagarik Suraksha Sanhita, 2023",
        "act_number": "Act No. 46 of 2023",
        "gazette_date": "25 December 2023",
        "effective_date": "1 July 2024",
    },
    "250882_english_01042024_0.pdf": {
        "code": "bsa-2023",
        "short_name": "BSA 2023",
        "full_name": "Bharatiya Sakshya Adhiniyam, 2023",
        "act_number": "Act No. 47 of 2023",
        "gazette_date": "25 December 2023",
        "effective_date": "1 July 2024",
    },
}

# Transparent Verification Status Constants
VERIFIED_STATUTORY_TEXT = "VERIFIED_STATUTORY_TEXT"
CLAIM_SUPPORTED = "CLAIM_SUPPORTED"
PARTIALLY_SUPPORTED = "PARTIALLY_SUPPORTED"
UNSUPPORTED_CORPUS = "UNSUPPORTED_CORPUS"
CONFLICTING_EVIDENCE = "CONFLICTING_EVIDENCE"
SOURCE_UNAVAILABLE = "SOURCE_UNAVAILABLE"
INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE"


def get_statute_info(filename: str) -> Dict[str, str]:
    """Resolve raw PDF filename to canonical metadata."""
    if filename in STATUTE_CANONICAL:
        return STATUTE_CANONICAL[filename]
    lower = (filename or "").lower()
    if "bnss" in lower or "suraksha" in lower:
        return STATUTE_CANONICAL["250884_2_english_01042024.pdf"]
    if "bns" in lower:
        return STATUTE_CANONICAL["BNS2023.pdf"]
    if "bsa" in lower or "sakshya" in lower:
        return STATUTE_CANONICAL["250882_english_01042024_0.pdf"]
    return {
        "code": "unknown",
        "short_name": filename or "Unknown Statute",
        "full_name": filename or "Unknown Statute",
        "act_number": "N/A",
        "gazette_date": "N/A",
        "effective_date": "1 July 2024",
    }


ACT_PATTERNS = {
    "BNSS": r"BNSS|Bharatiya Nagarik Suraksha Sanhita",
    "BNS": r"BNS|Bharatiya Nyaya Sanhita",
    "BSA": r"BSA|Bharatiya Sakshya Adhiniyam",
    "IPC": r"IPC|Indian Penal Code",
    "CRPC": r"Cr\.?P\.?C|Code of Criminal Procedure|Criminal Procedure Code",
    "IEA": r"IEA|(?:Indian )?Evidence Act",
}
REPEALED_ACTS = {"IPC", "CRPC", "IEA"}
OTHER_LAW = "OTHER"
OUTSIDE_ACTS = REPEALED_ACTS | {OTHER_LAW}  # laws the corpus does not contain

_ACT = "|".join(ACT_PATTERNS.values())
# Clause labels such as (1), (a) or (iv), but not an Act's name in brackets.
_NUM = r"\d{1,3}[A-Z]?(?![0-9A-Z])(?:\s*\((?:\d{1,3}|[A-Z]{1,2}|[IVX]+)\)(?:\s*[-–]\s*(?=\())?)*"
CITATION_RE = re.compile(
    rf"(?:\b(?P<before>{_ACT})(?:,?\s*(?:1860|1872|1973|2023))?[\s:(*]+)?"
    # "section 64, 65 and 66" is a list; "Section 103, 5 or more persons" is not.
    rf"\b(?<!sub[-‑– ])(?:(?:Sections|Section(?=\s+{_NUM}\s*,\s*{_NUM}(?:\s*,|\s+(?:and|or)\s)\s*(?:and\s|or\s)?\s*{_NUM}))\s+(?P<many>{_NUM}(?:\s*(?:,\s*(?:and|or)\b|,|and\b|or\b|&|to\b|[-–/])\s*{_NUM})*)"
    rf"|(?:Section|Sec\.?)\s+(?P<one>{_NUM}))"
    rf"(?:[\s,*(]*(?:(?:of|under|in)\s+)?(?:the\s+)?(?:(?:repealed|old|erstwhile)\s+)?(?P<after>{_ACT})\b)?",
    re.IGNORECASE,
)


def _act_code(name: Optional[str]) -> Optional[str]:
    for code, pattern in ACT_PATTERNS.items():
        if name and re.fullmatch(pattern, name, re.IGNORECASE):
            return code
    return None


def _chunk_act(chunk: Dict[str, Any]) -> str:
    return get_statute_info(chunk.get("source", ""))["code"].split("-")[0].upper()


# "Section 65 and sub-section (2) of Section 70 of the BNS": the Act belongs to both.
_SAME_PHRASE = re.compile(
    r"[\s*]*(?:,[\s*]*(?:and|or)?|and|or|&|read with)[\s*]*(?:(?:sub-?section|clause)s?\s*(?:\(\w+\)[\s,]*(?:and|or)?\s*)+of[\s*]+)?",
    re.IGNORECASE,
)


_LAW_WORD = (
    r"(?!(?:The|This|That|An|Under|In|Of|New|Old|See|Also|Sanhita|Adhiniyam|Chapter|Sections?|BNSS?|BSA)\b)[A-Z][\w&'’.-]*"
)
_OTHER_LAW = rf"(?:{_LAW_WORD}\s+(?:(?:of|and|from|for|to|the)\s+)*){{1,8}}(?:Act|Code|Rules)\b|Constitution\b"
# "Section 6 of the General Clauses Act", "Section 66 IT Act"
_OTHER_LAW_RE = re.compile(rf"[\s*,(]*(?:of\s+)?(?:the\s+)?(?:{_OTHER_LAW})")
_LAW_NAME_RE = re.compile(rf"\b(?:(?P<act>(?i:{_ACT}))\b|(?:{_OTHER_LAW}))")
_SENTENCE_END = re.compile(r"[.;!?][*\"”)]*\s+(?=[A-Z*\"“])")


def _citation_spans(text: str) -> List[Tuple[int, int, Optional[str], str]]:
    """Every section reference in order, as (start, end, act, section)."""
    text = text or ""
    spans = []
    following = None
    for m in reversed(list(CITATION_RE.finditer(text))):
        act = _act_code(m.group("after") or m.group("before"))
        if not act and following and _SAME_PHRASE.fullmatch(text, m.end(), following[0]):
            act = following[1]
        if not act and _OTHER_LAW_RE.match(text, m.end()):
            act = OTHER_LAW
        following = (m.start(), act if act not in REPEALED_ACTS else None)
        if m.group("one"):
            word = re.search(r"Sec\w*\.?\s+$", text[m.start():m.start("one")], re.IGNORECASE)
            number = re.match(r"\d+[A-Z]?", m.group("one"), re.IGNORECASE)[0]
            found = [(m.start() + word.start(), m.end("one"), act, number.upper())]
        else:
            found = [
                (m.start("many") + n.start(), m.start("many") + n.end(), act, n[1].upper())
                for n in re.finditer(r"(\d+[A-Z]?)(?:\s*[-–]?\s*\([^)]*\))*", m.group("many"), re.IGNORECASE)
            ]
        spans = found + spans
    return spans


def _numbered_provisions(text: str) -> List[str]:
    """Section numbers printed as in the Act: a line starting "103. (1)"."""
    return re.findall(r"(?:^|\n)\s*([0-9]{1,3})\.\s*\(", text or "")


def _all_citations(text: str) -> set:
    """Every (act, section) reference in the text; act is None when it is not named."""
    found = {(act, num) for _, _, act, num in _citation_spans(text)}
    return found | {(None, num) for num in _numbered_provisions(text)}


def extract_citations(text: str) -> List[Tuple[Optional[str], str]]:
    """
    Sections of the 2023 Acts cited in the text, as (act, section).
    Repealed-act sections are left out: the corpus cannot confirm or refute them.
    """
    return _sorted_citations(_all_citations(text))


def _sorted_citations(found: set) -> List[Tuple[Optional[str], str]]:
    named = {num for act, num in found if act}
    kept = {
        (act, num) for act, num in found
        if act not in OUTSIDE_ACTS
        and (act or (num.isdigit() and num not in named))
    }
    return sorted(kept, key=lambda c: (int(re.sub(r"\D", "", c[1])), c[1], c[0] or ""))


def extract_section_numbers(text: str) -> List[str]:
    """Extract referenced statutory section numbers from generated text."""
    return list(dict.fromkeys(num for _, num in extract_citations(text)))


def find_section_in_chunks(
    section_num: str,
    chunks: List[Dict[str, Any]],
    act: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Find evidence for a section: in the Act's own chunks, or where another Act names it."""
    all_chunks = chunks
    chunks = [c for c in chunks if act in (None, _chunk_act(c))]
    for chunk in chunks:
        own = [number for number, _ in statute_service.sections_in(chunk)]
        if section_num in chunk.get("operative_sections", []) + own:
            return chunk
    header = re.compile(rf"(?<![\d.])(?<!section ){re.escape(section_num)}\.\s*[(A-Z]")
    for chunk in chunks:
        text = chunk.get("text", "")
        refs = _all_citations(text)
        if (None, section_num) in refs or (_chunk_act(chunk), section_num) in refs or header.search(text):
            return chunk
    if act:
        for chunk in all_chunks:
            if (act, section_num) in _all_citations(chunk.get("text", "")):
                return chunk
    return None


EXAMPLES_RE = re.compile(r"(?ims)^#+\s*ILLUSTRATIVE EXAMPLES.*?(?=^#{1,3}\s|\Z)")
QUOTE_RE = re.compile(r'"([^"]+)"|“((?:[^“”]|“[^“”]*”)+)”')
BLOCKQUOTE_RE = re.compile(r"(?m)(?:^[ \t]*>.*(?:\n|\Z))+")
MIN_QUOTE_WORDS = 4  # shorter quotes are usually defined terms


def _quote_spans(answer: str) -> List[Tuple[int, int]]:
    """Quotations worth checking. Paragraph by paragraph, so a stray mark cannot spoil the rest."""
    examples = [m.span() for m in EXAMPLES_RE.finditer(answer)]
    spans = []
    for paragraph in re.finditer(r"(?s)\S.*?(?=\n[ \t]*\n|\Z)", answer):
        found = [m.span() for m in QUOTE_RE.finditer(answer, *paragraph.span())]
        for block in BLOCKQUOTE_RE.finditer(paragraph[0]):
            start, end = (paragraph.start() + i for i in block.span())
            if not any(start <= s < end for s, _ in found):
                spans.append((start, start + len(block[0].rstrip())))
        spans += found
    return sorted(
        (start, end) for start, end in spans
        if len(re.findall(r"\w+", answer[start:end])) >= MIN_QUOTE_WORDS
        and "in the supplied excerpts" not in answer[start:end]  # the prompt's own "no exceptions" sentence
        and not any(s <= start < e for s, e in examples)
    )


def _blocks(answer: str) -> List[Tuple[int, int, str]]:
    """(start, end, text) of every heading, list item and paragraph."""
    starts = {0}
    for line in re.finditer(r"(?m)^[ \t]*(?:(#)|[-*+][ \t]|\d{1,2}\.[ \t]|$).*(?:\n|\Z)", answer):
        starts.add(line.start())
        if line[1] or not line[0].strip():
            starts.add(line.end())
    edges = sorted(s for s in starts if s < len(answer)) + [len(answer)]
    return [(s, e, answer[s:e]) for s, e in zip(edges, edges[1:]) if answer[s:e].strip()]


def _is_heading(block: str) -> bool:
    return block.lstrip().startswith("#")


def _laws(text: str) -> List[Tuple[int, str]]:
    """Every law named in the text, as (position, act code or OTHER_LAW)."""
    return [(m.start(), _act_code(m["act"]) or OTHER_LAW) for m in _LAW_NAME_RE.finditer(text)]


def _only_act(text: str) -> Optional[str]:
    acts = {act for _, act in _laws(text)} - OUTSIDE_ACTS
    return acts.pop() if len(acts) == 1 else None


def _answer_citations(
    question: str, answer: str, context_chunks: List[Dict[str, Any]],
) -> List[Tuple[int, int, Optional[str], str]]:
    """The answer's citations with the Act each one means; the Act is None when that is unclear."""
    spans = _citation_spans(answer)
    blocks = _blocks(answer)
    asked = _only_act(question)
    # "Section 5 of BNS" names the Act for Section 5 only, not for the sentences after it.
    tied = {
        m.start("after") for m in CITATION_RE.finditer(answer) if m["after"]
    } | {
        law.end() for m in CITATION_RE.finditer(answer) if (law := _OTHER_LAW_RE.match(answer, m.end()))
    }
    laws = []  # (start, end, act, tied)
    for m in _LAW_NAME_RE.finditer(answer):
        act = _act_code(m["act"]) or OTHER_LAW
        is_tied = m.start() in tied or m.end() in tied or bool(
            re.search(r"\bsections\s+(?:of|in|under)\s+(?:the\s+)?$", answer[:m.start()], re.IGNORECASE)
        )
        if laws and laws[-1][2] == act and re.fullmatch(r"(?:,?\s*2023)?[\s*]*\(", answer[laws[-1][1]:m.start()]):
            is_tied = laws[-1][3]  # "Bharatiya Nyaya Sanhita, 2023 (BNS)" is one name
        laws.append((m.start(), m.end(), act, is_tied))

    def resolve(start: int, end: int, number: str) -> Tuple[Optional[str], bool]:
        """The Act, and whether something close to the citation says so."""
        b = max(i for i, block in enumerate(blocks) if block[0] <= start)
        block_start, block_end, _ = blocks[b]
        stops = [m.end() for m in _SENTENCE_END.finditer(answer, block_start, block_end)]
        sentence = max([block_start, *(s for s in stops if s <= start)])
        sentence_end = min([block_end, *(s for s in stops if s > end)])

        nearest, introduces = next((
            (act, bool(re.fullmatch(r"(?:,?\s*\d{4})?[\s,:()*]*", answer[stop:start])))
            for at, stop, act, is_tied in reversed(laws) if not is_tied and sentence <= at < start
        ), (None, False))
        if nearest and nearest not in OUTSIDE_ACTS and introduces:
            return nearest, True
        same_number = {act for _, _, act, n in spans if n == number and act}
        if same_number:
            return (same_number.pop() if len(same_number) == 1 else None), True
        if nearest and nearest not in OUTSIDE_ACTS and asked in (None, nearest):
            return nearest, False
        repealed_after = any(
            act in REPEALED_ACTS and not is_tied and end <= at < sentence_end for at, _, act, is_tied in laws
        )
        if nearest in OUTSIDE_ACTS or repealed_after:  # "Under the Arms Act, Section 27": ours only if a passage has it
            return (None if find_section_in_chunks(number, context_chunks) else OTHER_LAW), True

        # Named earlier in the block, or in the heading or "Under the BNSS:" line that introduces it.
        places = [(block_start, start)]
        for s, e, text in reversed(blocks[:b]):
            if _is_heading(text) or text.rstrip(" \t\n*").endswith(":"):
                places.append((s, e))
            if _is_heading(text):
                break
        for low, high in places:
            named = [(act, is_tied) for at, _, act, is_tied in laws
                     if low <= at < high and act not in OUTSIDE_ACTS and not (is_tied and asked)]
            if named:
                act, is_tied = named[-1]
                if asked not in (None, act) or is_tied and not find_section_in_chunks(number, context_chunks, act):
                    return (None, False)
                return act, True
        return asked or _only_act(answer), False

    found = [
        (s, e, n, *((act, True) if act else resolve(s, e, n) if n.isdigit() else (OTHER_LAW, True)))
        for s, e, act, n in spans
    ]
    # A section placed only by a passing mention follows the same number's clearer citations.
    clear = {}
    for _, _, number, act, sure in found:
        if sure and act and act not in OUTSIDE_ACTS:
            clear.setdefault(number, set()).add(act)
    return [
        (s, e, act if sure or len(clear.get(number, ())) != 1 else next(iter(clear[number])), number)
        for s, e, number, act, sure in found
    ]


def _link_proofs(
    answer: str, context_chunks: List[Dict[str, Any]], spans: List[Tuple[int, int, Optional[str], str]],
) -> Tuple[str, List[Dict[str, Any]]]:
    """Insert a "#proof-N" link at every citation and quotation, where N indexes the returned list."""
    retrieved: Dict[str, Dict[int, Dict[str, Any]]] = {}
    for chunk in context_chunks:
        if not chunk.get("is_toc"):
            retrieved.setdefault(get_statute_info(chunk.get("source", ""))["code"], {})[chunk["chunk_id"]] = chunk

    passages: Dict[str, List[str]] = {}
    for code, chunks in retrieved.items():
        runs = []
        for chunk_id in sorted(chunks):
            text = chunks[chunk_id].get("text", "")
            if chunk_id - 1 in chunks:
                runs[-1] = join_passages(runs[-1], text)
            else:
                runs.append(text)
        passages[code] = [clean_passage(run) for run in runs]

    def own_text_retrieved(code: str, number: str) -> bool:
        return any(
            number in c.get("operative_sections", []) + [n for n, _ in statute_service.sections_in(c)]
            for c in retrieved.get(code, {}).values()
        )

    quotes = _quote_spans(answer)
    blocks = _blocks(answer)
    cited = [  # (start, end, statute code or None if unclear, section) for the answer's own citations
        (start, end, act and f"{act.lower()}-2023", number) for start, end, act, number in spans
        if act not in OUTSIDE_ACTS and not any(s <= start < e for s, e in quotes)
    ]

    def proof(kind, status, label, code=None, number=None, ranges=()):
        return {
            "kind": kind, "status": status, "label": label, "statute_code": code,
            "statute_short": code and code.replace("-", " ").upper(), "section_num": number, "ranges": list(ranges),
        }

    def check_section(code: str, number: str) -> Dict[str, Any]:
        if own_text_retrieved(code, number):
            return proof("section", "found", "Section found in sources", code, number)
        if find_section_in_chunks(number, context_chunks, code.split("-")[0].upper()):
            label = "Named in the retrieved passages, but its own text was not retrieved"
            return proof("section", "mentioned", label, code, number)
        return proof("section", "not_retrieved", "not in retrieved sources", code, number)

    def in_heading(start: int) -> bool:
        return any(s <= start < e and _is_heading(text) for s, e, text in blocks)

    def cited_near(start: int) -> List[Tuple[Optional[str], str]]:
        """Sections cited beside the quote and in its heading, or else in the nearest earlier block or source line."""
        def cited_in(block):
            return [(c, n) for s, _, c, n in cited if block[0] <= s < block[1]]

        b = max(i for i, block in enumerate(blocks) if block[0] <= start)
        heading = next((cited_in(block) for block in reversed(blocks[:b]) if _is_heading(block[2])), [])
        beside = cited_in(blocks[b])
        if beside:
            return beside + heading
        earlier = next((near for near in map(cited_in, reversed(blocks[:b])) if near), [])
        # "Section 173 of BNSS:" covers the whole list under it.
        earlier += next((cited_in(x) for x in reversed(blocks[:b]) if x[2].rstrip(" \t\n*").endswith(":")), [])
        after = blocks[b + 1:b + 2]
        is_source_line = after and len(re.findall(r"\w+", after[0][2])) <= 12 and not _is_heading(after[0][2])
        return earlier + (cited_in(after[0]) if is_source_line else [])

    def check_quote(start: int, end: int) -> Dict[str, Any]:
        quote = answer[start:end]
        found_in = {
            code: [found for found in (find_quote(quote, text) for text in texts) if found]
            for code, texts in passages.items()
        }
        matches = {code: {found[0] for found in results} for code, results in found_in.items()}
        kind = "exact" if any("exact" in k for k in matches.values()) else "gap"
        codes = [code for code, kinds in matches.items() if kind in kinds]
        if not codes:
            return proof("quote", "not_found", "quote not found")

        near = cited_near(start)
        held = [
            (code, number) for code in codes
            for chunk in retrieved[code].values() for number, _ in statute_service.sections_in(chunk)
        ]
        status, label = (
            ("found", "exact quote found") if kind == "exact"
            else ("gap", "words match, but the source has extra text in between")
        )
        for code, number in [*(n for n in near if n[0] in codes), *held]:
            section = statute_service.get_section_detail(code, number)
            if not section:
                continue
            # Answers often quote a BNS section together with the heading printed before it.
            heading = f"{section['title']}. " if code == "bns-2023" else ""
            found = find_quote(quote, heading + section["section_text"])
            if not found or found[0] != kind:
                continue
            ranges = [(max(s - len(heading), 0), e - len(heading)) for s, e in found[1] if e > len(heading)]
            unlisted = section["may_include_next"] and any(
                c in (code, None) and not statute_service.get_section_detail(code, n) for c, n in near
            )
            if near and not {(code, number), (None, number)} & set(near) and not unlisted and kind == "exact":
                status = "elsewhere"
                label = f"exact quote found, but in Section {number} {section['statute_short']}"
            return proof("quote", status, label, code, number, ranges)
        if kind == "exact" and all(len(f[1]) > 1 for code in codes for f in found_in[code] if f[0] == kind):
            # An ellipsis could be joining the words of two different sections.
            return proof("quote", "gap", "the parts match, but not within one section")
        return proof("quote", status, label)

    links = [(s, e, check_section(code, number)) for s, e, code, number in cited if code and not in_heading(s)]
    links += [(e, e, check_quote(s, e)) for s, e in quotes]
    links.sort(key=lambda link: link[0])

    parts, position = [], 0
    for index, (start, end, item) in enumerate(links):
        text = f"[{answer[start:end]}]" if end > start else f" [{item['label']}]"
        parts += [answer[position:start], f"{text}(#proof-{index})"]
        position = end
    return "".join([*parts, answer[position:]]), [item for _, _, item in links]


NUMBER_WORDS = {
    "one": "1", "two": "2", "three": "3", "four": "4", "five": "5",
    "six": "6", "seven": "7", "eight": "8", "nine": "9", "ten": "10",
    "eleven": "11", "twelve": "12", "thirteen": "13", "fourteen": "14", "fifteen": "15",
    "sixteen": "16", "seventeen": "17", "eighteen": "18", "nineteen": "19", "twenty": "20",
    "thirty": "30", "forty": "40", "fifty": "50", "sixty": "60", "seventy": "70",
    "eighty": "80", "ninety": "90", "hundred": "100",
    "thousand": "1000",
}
TENS = ["twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]


def _figures(text: str) -> set:
    """Numbers (digits or words) and punishment terms stated in a passage."""
    text = text.lower().replace(",", "")
    text = re.sub(
        r"\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)[\s\u2010-\u2015-]+(one|two|three|four|five|six|seven|eight|nine)\b",
        lambda m: str(10 * (2 + TENS.index(m[1])) + int(NUMBER_WORDS[m[2]])), text,
    )
    for word, digit in NUMBER_WORDS.items():
        text = re.sub(rf"\b{word}\b", digit, text)
    found = set(re.findall(r"\b\d+\b", text))
    for term in ("death", "imprisonment for life", "life imprisonment",
                 "community service", "fine"):
        if re.search(rf"\b{term}\b", text):
            found.add("imprisonment for life" if term == "life imprisonment" else term)
    return found


def unmatched_figures(
    section_num: str,
    answer: str,
    chunks: List[Dict[str, Any]],
    act: Optional[str] = None,
) -> List[str]:
    """
    Figures claimed alongside a section that the Act's retrieved text never states.
    A lexical check only: it cannot confirm that a claim is correct.
    """
    # Whole Act, not one chunk: long sections run on into chunks that never repeat their number.
    evidence = set()
    for chunk in chunks:
        if act in (None, _chunk_act(chunk)):
            evidence |= _figures(chunk.get("text", ""))

    # Hypothetical examples invent their own numbers.
    answer = EXAMPLES_RE.sub("", answer)
    missing = set()
    for sentence in re.split(r"(?<=[.!?])\s+(?=[A-Z])|\n+", answer):
        if not {(act, section_num), (None, section_num)} & _all_citations(sentence):
            continue
        claim = re.sub(
            r"^\W*\d+\.\s|\b(?:Pages?|Chunks?(?: Identifiers?)?|Exceptions?|Explanations?|Illustrations?)[\s#:*]*"
            r"\d+(?:\s*(?:,|and|&|[-–])\s*\d+)*"
            r"|sub-?sections?\s*\(?\d+\)?(?:\s*(?:,|and|or|to)\s*\(?\d+\)?)*|\b(?:1860|1872|1973|2023|2024)\b",
            " ", CITATION_RE.sub(" ", sentence), flags=re.IGNORECASE,
        )
        missing |= _figures(claim) - evidence
    return sorted(missing)


def generate_follow_up_questions(
    question: str,
    sections: List[str],
    statutes: List[str],
    has_exceptions: bool = False,
) -> List[str]:
    """Generate context-aware, substantive follow-up legal queries."""
    follow_ups = []
    q_lower = question.lower()

    if "2" in sections or "definition" in q_lower:
        follow_ups.append("How are 'document' and 'electronic records' defined in Section 2(8) of BNS 2023?")
        follow_ups.append("What is the definition of 'public servant' under Section 2(28) of BNS 2023?")
        follow_ups.append("How does Section 2 of BNS compare with Section 2 of BNSS (Definitions)?")
    elif "murder" in q_lower or "103" in sections or "101" in sections:
        follow_ups.append("How does BNS Section 103 differ from the repealed IPC Section 302?")
        follow_ups.append("What are the statutory exceptions where culpable homicide is not murder under Section 101?")
        follow_ups.append("What are the provisions for group/mob lynching under Section 103(2) of BNS?")
    elif "theft" in q_lower or "303" in sections:
        follow_ups.append("What are the essential ingredients of theft under Section 303 of BNS 2023?")
        follow_ups.append("How does community service apply to petty theft of value less than five thousand rupees?")
        follow_ups.append("How does Section 303 BNS correspond to Section 378/379 of the repealed IPC?")
    elif "bail" in q_lower or "480" in sections or "482" in sections:
        follow_ups.append("What are the conditions for anticipatory bail under Section 482 of BNSS 2023?")
        follow_ups.append("What are the special provisos for bail to women and minors under Section 480 BNSS?")
        follow_ups.append("How does Section 480 BNSS correspond to Section 437 of the old CrPC?")
    elif "electronic" in q_lower or "63" in sections:
        follow_ups.append("What certificate requirements govern electronic evidence admissibility under Section 63 BSA?")
        follow_ups.append("How does Section 63 BSA replace Section 65B of the repealed Indian Evidence Act?")
        follow_ups.append("Can electronic records in mobile phones and server logs be admitted as primary evidence?")
    elif "fir" in q_lower or "173" in sections:
        follow_ups.append("What is the statutory timeline for signing an electronically submitted Zero FIR under BNSS?")
        follow_ups.append("Under what circumstances can a preliminary inquiry be conducted before registering an FIR?")
        follow_ups.append("What remedies are available under Section 175 BNSS if a police officer refuses to register an FIR?")

    if len(follow_ups) < 3 and sections:
        first_sec = sections[0]
        statute_name = statutes[0] if statutes else "the new code"
        follow_ups.append(f"What are the statutory exceptions and provisos under Section {first_sec}?")
        follow_ups.append(f"What was the prior equivalent provision of Section {first_sec} under the repealed act?")
        follow_ups.append(f"What procedural protocols or punishments apply to Section {first_sec}?")

    if len(follow_ups) < 3:
        follow_ups.extend([
            "What procedural safeguards apply under the Bharatiya Nagarik Suraksha Sanhita (BNSS)?",
            "How do the 2023 criminal codes address digital and electronic documentation?",
            "What are the non-bailable offence definitions across the new Sanhitas?",
        ])

    return follow_ups[:4]


def verify_answer(
    question: str,
    answer: str,
    context_chunks: List[Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Run complete citation and grounded verification engine.
    Returns structured verification results, checks, and citation mappings.
    """
    q_analysis = analyze_legal_query(question)

    # Only the summary decides this: a full answer may still note one gap further down.
    parts = re.split(r"(?m)^#+\s", answer)
    summary = next((p for p in parts if p.strip()), "").lower()
    is_abstention = (
        "insufficient evidence" in summary
        or "does not contain enough evidence" in summary
        or "not supported by the supplied" in summary
    )

    # 1. Identify all cited section numbers in the generated answer
    spans = _answer_citations(question, answer, context_chunks)
    resolved = {(act, num) for _, _, act, num in spans}
    known = {num for _, num in resolved}
    fallback_act = _only_act(question) or _only_act(answer)
    resolved |= {(fallback_act, num) for num in _numbered_provisions(answer) if num not in known}
    cited = _sorted_citations(resolved)
    cited_sections = [num for _, num in cited]

    # 2. Check each cited section against the context chunks
    citations = []
    supported_sections_count = 0
    statute_codes_seen = set()
    has_toc_in_context = any(c.get("is_toc", False) for c in context_chunks)
    has_operative_in_context = any(not c.get("is_toc", False) for c in context_chunks)

    mismatched_sections = []

    for act, sec in cited:
        matching_chunk = find_section_in_chunks(sec, context_chunks, act)
        if matching_chunk:
            supported_sections_count += 1
            meta = get_statute_info(act or matching_chunk.get("source", ""))
            statute_codes_seen.add(meta["short_name"])

            page_start = matching_chunk.get("page_start", matching_chunk.get("page"))
            page_end = matching_chunk.get("page_end", matching_chunk.get("page"))
            page_str = (
                f"Page {page_start}"
                if page_start == page_end or page_end is None
                else f"Pages {page_start}–{page_end}"
            )

            citations.append({
                "section": f"Section {sec}",
                "section_num": sec,
                "statute_code": meta["code"],
                "statute_name": meta["full_name"],
                "statute_short": meta["short_name"],
                "source_file": matching_chunk.get("source"),
                "gazette_page": page_str,
                "chunk_id": matching_chunk.get("chunk_id"),
                "status": VERIFIED_STATUTORY_TEXT if not matching_chunk.get("is_toc") else PARTIALLY_SUPPORTED,
                "status_label": "Section found in sources" if not matching_chunk.get("is_toc") else "Found in Index/Concordance Table",
                "evidence_snippet": (matching_chunk.get("text", "")[:350] + "…")
                if len(matching_chunk.get("text", "")) > 350
                else matching_chunk.get("text", ""),
                "rerank_score": matching_chunk.get("rerank_score"),
            })
            missing = unmatched_figures(sec, answer, context_chunks, act)
            if missing:
                mismatched_sections.append(sec)
                citations[-1]["status"] = PARTIALLY_SUPPORTED
                citations[-1]["status_label"] = f"Check claim: {', '.join(missing)} not in source"
        else:
            meta = get_statute_info(act) if act else {}
            citations.append({
                "section": f"Section {sec}",
                "section_num": sec,
                "statute_code": meta.get("code", "unknown"),
                "statute_name": meta.get("full_name", "Indian Statutory Law"),
                "statute_short": meta.get("short_name", "Statute"),
                "source_file": None,
                "gazette_page": "N/A",
                "chunk_id": None,
                "status": UNSUPPORTED_CORPUS,
                "status_label": "Not found in retrieved sources",
                "evidence_snippet": "No retrieved passage contains this section.",
                "rerank_score": None,
            })

    # Map all retrieved sources with canonical info
    enriched_sources = []
    for idx, c in enumerate(context_chunks):
        meta = get_statute_info(c.get("source", ""))
        statute_codes_seen.add(meta["short_name"])
        page_start = c.get("page_start", c.get("page"))
        page_end = c.get("page_end", c.get("page"))
        page_str = (
            f"Page {page_start}"
            if page_start == page_end or page_end is None
            else f"Pages {page_start}–{page_end}"
        )

        operative_secs = c.get("operative_sections") or []
        target_sec = c.get("target_section")
        extracted_secs = extract_section_numbers(c.get("text", ""))

        # Prioritize ground-truth operative provisions over incidental cross-references
        if target_sec and (target_sec in operative_secs or not operative_secs):
            primary_sec = target_sec
            chunk_sections = [target_sec] + [s for s in operative_secs if s != target_sec] + [s for s in extracted_secs if s != target_sec and s not in operative_secs]
        elif operative_secs:
            primary_sec = operative_secs[0]
            chunk_sections = list(dict.fromkeys(operative_secs + extracted_secs))
        elif extracted_secs:
            primary_sec = extracted_secs[0]
            chunk_sections = extracted_secs
        else:
            primary_sec = None
            chunk_sections = []

        sec_title = None
        if primary_sec:
            sec_title = statute_service.get_section_title(meta["code"], primary_sec)

        # Relevance explanation
        method = c.get("retrieval_method", "hybrid_rrf")
        if method == "exact_statutory_provision":
            rel_exp = f"Direct operative provision for Section {primary_sec or ''} in {meta['short_name']}."
        elif method == "statutory_concordance":
            rel_exp = f"Verified historical concordance provision for {meta['short_name']}."
        else:
            rel_exp = f"Top-ranking hybrid lexical (BM25) and dense semantic match from {meta['short_name']}."

        # Grounding status
        if c.get("is_toc"):
            g_status = "INDEX_CONCORDANCE"
        else:
            g_status = "OPERATIVE_PROVISION"

        enriched_sources.append({
            "source": c.get("source"),
            "statute_code": meta["code"],
            "statute_name": meta["full_name"],
            "statute_short": meta["short_name"],
            "act_number": meta["act_number"],
            "gazette_date": meta["gazette_date"],
            "effective_date": meta["effective_date"],
            "chunk_id": c.get("chunk_id"),
            "page": c.get("page"),
            "page_start": page_start,
            "page_end": page_end,
            "page_display": page_str,
            "text": c.get("text"),
            "detected_sections": chunk_sections,
            "section_title": sec_title,
            "relevance_explanation": rel_exp,
            "grounding_status": g_status,
            "rerank_score": c.get("rerank_score"),
            "rrf_score": c.get("rrf_score"),
            "semantic_rank": c.get("semantic_rank"),
            "semantic_distance": c.get("semantic_distance"),
            "bm25_rank": c.get("bm25_rank"),
            "bm25_score": c.get("bm25_score"),
            "is_toc": c.get("is_toc", False),
            "retrieval_method": method,
        })

    # Act Consistency Check: Did we retrieve the Act requested by user?
    target_act = q_analysis.target_act
    act_consistent = True
    if target_act:
        wanted = q_analysis.search_acts or [target_act]
        act_consistent = any(_chunk_act(c) in wanted for c in context_chunks)

    # Compute Overall Verification Status
    if is_abstention:
        overall_status = INSUFFICIENT_EVIDENCE
        overall_label = "The retrieved passages do not answer this question"
    elif len(context_chunks) == 0:
        overall_status = SOURCE_UNAVAILABLE
        overall_label = "Sources Unavailable"
    elif not act_consistent:
        overall_status = CONFLICTING_EVIDENCE
        overall_label = f"Act Mismatch: Requested {target_act}, evidence contains different statute"
    elif supported_sections_count < len(cited_sections):
        overall_status = UNSUPPORTED_CORPUS
        overall_label = f"{len(cited_sections) - supported_sections_count} cited section(s) not found in sources"
    elif mismatched_sections:
        overall_status = PARTIALLY_SUPPORTED
        overall_label = "Some claimed figures are not in the source text"
    elif supported_sections_count > 0 and has_operative_in_context:
        overall_status = VERIFIED_STATUTORY_TEXT
        overall_label = "Cited sections found; claims not verified"
    elif len(context_chunks) > 0 and len(cited_sections) == 0:
        overall_status = PARTIALLY_SUPPORTED
        overall_label = "Evidence Retrieved & Analyzed"
    else:
        overall_status = PARTIALLY_SUPPORTED
        overall_label = "Partially Supported"

    # Specific Verification Checks
    checks = [
        {
            "id": "act_consistency",
            "name": "Target Act Identification & Consistency",
            "passed": act_consistent,
            "detail": (
                f"Retrieved evidence matches target enactment ({target_act})."
                if target_act and act_consistent
                else f"Multi-statute legal synthesis across {', '.join(statute_codes_seen) if statute_codes_seen else 'Gazette Acts'}."
            ),
        },
        {
            "id": "section_existence",
            "name": "Section Identity & Text Confirmation",
            "passed": supported_sections_count == len(cited_sections),
            "detail": (
                f"{supported_sections_count} of {len(cited_sections)} cited sections found in the retrieved passages."
                if cited_sections
                else "General statutory synthesis without specific section invocation."
            ),
        },
        {
            "id": "operative_text_check",
            "name": "Operative Provision Verification (Non-TOC)",
            "passed": has_operative_in_context,
            "detail": (
                "Passages contain substantive operative provisions (not mere Table of Contents or Index listings)."
                if has_operative_in_context
                else "Warning: Passages contain preliminary Table of Contents text."
            ),
        },
        {
            "id": "evidence_containment",
            "name": "Evidence Containment & Context Coverage",
            "passed": len(context_chunks) >= 1,
            "detail": f"Retrieved {len(context_chunks)} passages with adjacent context expansion.",
        },
    ]

    follow_ups = generate_follow_up_questions(
        question=question,
        sections=cited_sections,
        statutes=list(statute_codes_seen),
        has_exceptions="exception" in answer.lower(),
    )

    annotated_answer, proofs = _link_proofs(answer, context_chunks, spans)

    return {
        "annotated_answer": annotated_answer,
        "proofs": proofs,
        "overall_status": overall_status,
        "overall_label": overall_label,
        "is_abstention": is_abstention,
        "total_cited_sections": len(cited_sections),
        "supported_sections_count": supported_sections_count,
        "cited_sections": cited_sections,
        "citations": citations,
        "checks": checks,
        "follow_ups": follow_ups,
        "statutes_referenced": list(statute_codes_seen),
        "enriched_sources": enriched_sources,
        "act_consistent": act_consistent,
    }
