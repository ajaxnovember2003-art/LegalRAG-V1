"""
LegalRAG Issue Report Store

Saves the problems users report on answers to a local SQLite database.
"""

import json
import os
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List

DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent / "data" / "reports" / "reports.db"

SCHEMA = """
CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    citations TEXT NOT NULL,
    note TEXT NOT NULL
)
"""


def get_db_path() -> Path:
    """Database location. Set LEGALRAG_REPORTS_DB to override the default."""
    return Path(os.getenv("LEGALRAG_REPORTS_DB") or DEFAULT_DB_PATH)


def save_report(
    question: str,
    answer: str,
    citations: List[Dict[str, Any]],
    note: str,
) -> Dict[str, Any]:
    """Save one report and return its id and UTC time. Raises if it is not committed."""
    created_at = datetime.now(timezone.utc).isoformat(timespec="seconds")
    db_path = get_db_path()
    db_path.parent.mkdir(parents=True, exist_ok=True)

    with closing(sqlite3.connect(db_path, timeout=10)) as conn:
        with conn:  # commits on success, rolls back on error
            conn.execute(SCHEMA)
            cursor = conn.execute(
                "INSERT INTO reports (created_at, question, answer, citations, note) "
                "VALUES (?, ?, ?, ?, ?)",
                (created_at, question, answer, json.dumps(citations, ensure_ascii=False), note),
            )

    return {"id": cursor.lastrowid, "created_at": created_at}
