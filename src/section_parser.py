"""
Section parser for the source Acts in data/documents.

Reads each PDF by layout rather than as flat text, because the flat text loses
the two things that identify a section:

* Section numbers are printed in bold at the start of a section. Numbers in
  running text, tables of contents and schedules are not.
* In the Gazette PDFs (BNSS, BSA) a section's title is a small marginal note
  beside its first line. In the BNS PDF it is a bold line above the section.

Every title and every word of text returned here comes from the PDF. A section
that cannot be found is left out, and a title that cannot be found is None, so
that callers can report the gap instead of guessing.
"""

import re
from pathlib import Path
from typing import Any, Dict, List, NamedTuple, Optional, Tuple

import pymupdf

BOLD, ITALIC = 16, 2  # pymupdf span flags

SECTION_START = re.compile(r"^(\d{1,3})\s*\.")
# What follows the last section: the schedules, or the BNS PDF's closing rule.
END_OF_SECTIONS = re.compile(r"^(?:THE\s*(?:FIRST\s*)?SCHEDULE$|—{3,}$)")
CENTRED_HEADING = re.compile(r"^(?:[A-Z]\.\s*—|[^a-z]+$)")  # "A.—Summons", "OF PUNISHMENTS"
# Marginal reference to another Act, such as "10 of 1897." (not a title).
ACT_CITATION = re.compile(r"^\d+ of \d{4}\.?$")
RUNNING_HEADER = "THE GAZETTE OF INDIA EXTRAORDINARY"

# Where each kind of PDF puts its text, in points.
LAYOUTS = {
    # Official Gazette: 10pt body column, 8pt marginal notes on the outer edge.
    "gazette": {"first_page": 1, "body_x": (112, 482)},
    # BNS2023.pdf: one column. Pages 1-73 are the contents and the BNS/IPC
    # comparison table, which number their rows like sections.
    "bns": {"first_page": 74, "body_x": (0, 600)},
}


class Line(NamedTuple):
    page: int
    x0: float
    y0: float
    x1: float
    size: float
    bold: bool  # first visible span is bold
    all_bold: bool
    italic: bool
    text: str
    cells: Tuple[Tuple[float, str], ...] = ()  # pieces of the line, with their x0


def _line_text(spans: List[Dict[str, Any]]) -> str:
    """
    Text of a printed line. The BSA PDF often leaves out the space character
    between two words and only leaves a gap ("ThisAct"), so a clear gap between
    two letters is read as a space. Letters within a word are under 0.9pt apart.
    """
    text = ""
    right = None
    for char in (c for span in spans for c in span["chars"]):
        if right is not None and char["bbox"][0] - right > 0.9:
            text += " "
        text += char["c"]
        right = char["bbox"][2]
    return re.sub(r"\s+", " ", text).strip()


def _page_lines(page, page_number: int) -> List[Line]:
    lines = []
    for block in page.get_text("rawdict")["blocks"]:
        for raw in block.get("lines", []):
            text = _line_text(raw["spans"])
            spans = [s for s in raw["spans"] if any(c["c"].strip() for c in s["chars"])]
            if not spans or not text:
                continue
            lines.append(Line(
                page=page_number,
                x0=spans[0]["bbox"][0],
                y0=raw["bbox"][1],
                x1=raw["bbox"][2],
                size=spans[0]["size"],
                bold=bool(spans[0]["flags"] & BOLD),
                all_bold=all(s["flags"] & BOLD for s in spans),
                italic=all(s["flags"] & ITALIC for s in spans),
                text=text,
            ))
    return lines


def _reading_order(lines: List[Line]) -> List[Line]:
    """Sort top to bottom, and join pieces that sit on the same printed line."""
    rows: List[List[Line]] = []
    for line in sorted(lines, key=lambda l: (l.y0, l.x0)):
        if rows and abs(rows[-1][0].y0 - line.y0) < 4:
            rows[-1].append(line)
        else:
            rows.append([line])

    joined = []
    for row in rows:
        row.sort(key=lambda l: l.x0)
        # BNSS 480(2) prints "on" as "o", with the "n" at the end of the next line.
        if len(row) > 1 and joined and re.fullmatch("[a-z]", row[-1].text) and row[-1].x0 - row[-2].x1 > 20:
            joined[-1] = joined[-1]._replace(text=joined[-1].text + row.pop().text)
        joined.append(row[0]._replace(
            x1=max(l.x1 for l in row),
            all_bold=all(l.all_bold for l in row),
            text=" ".join(l.text for l in row),
            cells=tuple((l.x0, l.text) for l in row),
        ))
    return joined


def _join(parts: List[str]) -> str:
    text = ""
    for part in parts:
        text += part if not text or text.endswith("-") else f" {part}"
    return text


def _line_pitch(lines: List[Line]) -> float:
    """Usual distance between two lines of the same paragraph on this page."""
    gaps = sorted(b.y0 - a.y0 for a, b in zip(lines, lines[1:]))
    return gaps[len(gaps) // 5] if gaps else 12.0


def _table_rows(lines: List[Line]) -> List[str]:
    """
    Lay out a three-column Gazette table (BNSS section 359) one row per line.

    Every row has its section number in the middle column on its first line, so
    that is where a new row starts. The column numbers "1 2 3" close the
    heading, and are printed again at the top of each page.
    """
    rows: List[List[List[str]]] = []
    in_heading = True
    for line in lines:
        columns = [0 if x < 215 else 1 if x < 340 else 2 for x, _ in line.cells]
        if line.text == "1 2 3":
            in_heading = False
            continue
        if not rows or (1 in columns and not in_heading):
            rows.append([[], [], []])
        for column, (_, text) in zip(columns, line.cells):
            rows[-1][column].append(text)
    return [" | ".join(_join(cell) for cell in row) for row in rows]


def _paragraphs(lines: List[Line], pitch: Dict[int, float]) -> str:
    """Join printed lines into paragraphs, using the wider gap between them."""
    paragraphs: List[str] = []
    current: List[str] = []
    table: Optional[List[Line]] = None
    previous = None

    for line in lines:
        if table is not None:
            # Text resumes with an indented line that spans the columns.
            if not (len(line.cells) == 1 and line.x0 > 138 and line.x1 > 400 and line.x0 < 200):
                table.append(line)
                continue
            paragraphs.extend(_table_rows(table))
            table = None
            new = True
        elif previous is None:
            new = True
        elif previous.page != line.page:
            new = bool(re.search(r"[.;:—]$", previous.text)) or line.text.startswith("(")
        else:
            new = line.y0 - previous.y0 > 1.2 * pitch[line.page]

        starts_table = line.text.upper() == "TABLE"
        if (new or starts_table) and current:
            paragraphs.append(_join(current))
            current = []
        current.append(line.text)
        previous = line

        if starts_table:
            paragraphs.append(_join(current))
            current, table = [], []

    if table:
        paragraphs.extend(_table_rows(table))
    if current:
        paragraphs.append(_join(current))
    return "\n".join(paragraphs)


def _marginal_titles(notes: List[Line], starts: List[Line]) -> List[Optional[str]]:
    """Match one page's marginal notes to the sections that start on it."""
    groups: List[List[Line]] = []
    for note in _reading_order(notes):
        beside_start = any(abs(note.y0 - s.y0) < 5 for s in starts)
        if not groups or beside_start or note.y0 - groups[-1][-1].y0 > 11:
            groups.append([])
        groups[-1].append(note)

    if len(groups) != len(starts):
        return [None] * len(starts)
    return [_join([l.text for l in g]) for g in groups]


def _drop_gazette_headings(lines: List[Line]) -> None:
    """Remove chapter headings printed after a section's last line."""
    while len(lines) > 1:
        line = lines[-1]
        centred = line.x0 > 130 and abs((line.x0 + line.x1) / 2 - 298) < 10
        if not (centred and (line.italic or CENTRED_HEADING.match(line.text))):
            break
        lines.pop()


def _pop_bns_title(lines: List[Line], pitch: Dict[int, float]) -> Optional[str]:
    """
    Remove the next section's title, and any chapter headings above it, from the
    end of a section. The title is the last paragraph, set flush left in bold.
    """
    title: List[Line] = []
    while len(lines) > 1:
        line = lines[-1]
        if title:
            below = title[0]
            if line.page != below.page or below.y0 - line.y0 > 1.2 * pitch[line.page]:
                break
        title.insert(0, lines.pop())

    if not title or not title[0].bold:
        lines.extend(title)
        return None

    # Headings are bold and centred: "CHAPTER II", "Of defamation".
    while len(lines) > 1 and lines[-1].all_bold and lines[-1].x0 > 105:
        lines.pop()
    return _join([l.text for l in title])


def parse_sections(pdf_path: Path, layout: str) -> List[Dict[str, Any]]:
    """Return every section in the PDF, in order, with its own title and text."""
    config = LAYOUTS[layout]
    left, right = config["body_x"]
    raw: List[Dict[str, Any]] = []
    preamble: List[Line] = []
    pitch: Dict[int, float] = {}
    ended = False

    with pymupdf.open(pdf_path) as document:
        for index in range(config["first_page"] - 1, len(document)):
            if ended:
                break
            lines = _page_lines(document[index], index + 1)
            header = [l.y0 for l in lines if l.text == RUNNING_HEADER]
            if header:
                lines = [l for l in lines if l.y0 > header[0] + 10]

            starts, notes, body = [], [], []
            for line in lines:
                if layout == "gazette" and line.size < 9:
                    outside = line.x0 >= right or line.x0 < left
                    if outside and not ACT_CITATION.match(line.text):
                        notes.append(line)
                    continue
                body.append(line)

            body = _reading_order(body)
            pitch[index + 1] = _line_pitch(body)
            for line in body:
                if END_OF_SECTIONS.match(line.text):
                    ended = True
                    break
                match = SECTION_START.match(line.text)
                if match and line.bold:
                    starts.append(line)
                    raw.append({"number": int(match[1]), "title": None, "lines": [line]})
                else:
                    (raw[-1]["lines"] if raw else preamble).append(line)

            if layout == "gazette" and starts:
                titles = _marginal_titles(notes, starts)
                for section, title in zip(raw[-len(starts):], titles):
                    section["title"] = title

    # Headings printed after one section belong to the next.
    previous = preamble
    for section in raw:
        if layout == "bns":
            section["title"] = _pop_bns_title(previous, pitch)
        else:
            _drop_gazette_headings(previous)
        previous = section["lines"]

    return [
        {
            "number": section["number"],
            "title": section["title"],
            "text": _paragraphs(section["lines"], pitch),
            "page_start": section["lines"][0].page,
            "page_end": section["lines"][-1].page,
        }
        for section in raw
    ]
