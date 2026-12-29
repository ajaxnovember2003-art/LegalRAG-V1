"""Find a quotation in a source text, ignoring only case, spacing and punctuation."""
import re
from typing import List, Optional, Tuple

MAX_GAP = 600    # letters of PDF margin text allowed inside a "gap" match
MIN_PIECE = 20   # each side of a gap must be long enough not to match by chance


def _squash(text: str) -> Tuple[str, List[int]]:
    """Letters and digits only, with the position each one came from."""
    index = [i for i, c in enumerate(text) if c.isalnum()]
    return "".join(text[i].lower()[0] for i in index), index


# Word parts that change a meaning: "admissible" is not "inadmissible", "with" is not "without".
NOT_SPLIT = {"in", "un", "non", "dis", "im", "il", "ir", "out"}


def find_quote(quote: str, text: str) -> Optional[Tuple[str, List[Tuple[int, int]]]]:
    """("exact" or "gap", ranges in text), or None. An ellipsis splits the quote into ordered parts."""
    source, index = _squash(text)
    words = set(re.findall(r"[^\W\d_]+", text.lower())) - NOT_SPLIT
    kind, ranges, pos = "exact", [], 0

    def cuts_word(at: int, before: bool) -> bool:
        """True when a quote edge at `at` falls inside a word. The PDFs lose spaces, so "thecommon" may be two words."""
        if not 0 < at < len(index) or index[at] != index[at - 1] + 1:
            return False
        if source[at - 1].isdigit() and source[at].isdigit():
            return True
        left = re.search(r"[^\W\d_]*$", text[:index[at]])[0].lower()
        right = re.match(r"[^\W\d_]*", text[index[at]:])[0].lower()
        return bool(left and right) and (left if before else right) not in words

    def locate(part: str, low: int, high: Optional[int] = None, starts=True, ends=True) -> int:
        at = source.find(part, low, high)
        while at >= 0 and (starts and cuts_word(at, True) or ends and cuts_word(at + len(part), False)):
            at = source.find(part, at + 1, high)
        return at

    def add(start, end):
        ranges.append((index[start], index[end - 1] + 1))

    for part in re.split(r"\[\s*(?:\.{3}|…)?\s*\]|\.(?:\s*\.){2,}|…", quote):
        part = _squash(part)[0]
        if not part:
            continue
        start = locate(part, pos)
        if start >= 0:
            pos = start + len(part)
            add(start, pos)
            continue
        low, high = 0, len(part)  # longest beginning of the part that the source contains
        while low < high:
            mid = (low + high + 1) // 2
            low, high = (mid, high) if locate(part[:mid], pos, ends=False) >= 0 else (low, mid - 1)
        rest = part[low:]
        if low < MIN_PIECE or len(rest) < MIN_PIECE:
            return None
        start = locate(part[:low], pos, ends=False)
        after = locate(rest, start + low, start + low + MAX_GAP + len(rest), starts=False)
        if after < 0:
            return None
        add(start, start + low)
        pos = after + len(rest)
        add(after, pos)
        kind = "gap"
    return (kind, ranges) if ranges else None
