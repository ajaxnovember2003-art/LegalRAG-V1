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
