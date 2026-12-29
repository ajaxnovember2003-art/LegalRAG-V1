import json
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from src.api import app

CITATION = {
    "section": "Section 103",
    "section_num": "103",
    "statute_code": "bns-2023",
    "statute_name": "Bharatiya Nyaya Sanhita, 2023",
    "statute_short": "BNS 2023",
    "source_file": "BNS2023.pdf",
    "gazette_page": "Page 32",
    "chunk_id": 7,
    "status": "verified",
    "status_label": "Verified",
    "evidence_snippet": "Whoever commits murder…",
    "rerank_score": 4.2,
}

REPORT = {
    "question": "What is the punishment for murder?",
    "answer": "Section 103 of the BNS — भारतीय न्याय संहिता.",
    "citations": [CITATION],
    "note": "  Wrong page  ",
}


class ReportsEndpointTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.db_path = Path(tmp.name) / "nested" / "reports.db"
        env = patch.dict(os.environ, {"LEGALRAG_REPORTS_DB": str(self.db_path)})
        env.start()
        self.addCleanup(env.stop)
        # Not used as a context manager, so the startup hook does not load the pipeline.
        self.client = TestClient(app)

    def rows(self):
        with closing(sqlite3.connect(self.db_path)) as conn:
            conn.row_factory = sqlite3.Row
            return [dict(r) for r in conn.execute("SELECT * FROM reports ORDER BY id")]

    def test_saves_every_field(self):
        before = datetime.now(timezone.utc).replace(microsecond=0)
        response = self.client.post("/api/reports", json=REPORT)
        after = datetime.now(timezone.utc)

        self.assertEqual(response.status_code, 201)
        [row] = self.rows()
        self.assertEqual(response.json(), {"id": row["id"], "created_at": row["created_at"]})
        self.assertEqual(row["question"], REPORT["question"])
        self.assertEqual(row["answer"], REPORT["answer"])
        self.assertEqual(json.loads(row["citations"]), [CITATION])
        self.assertEqual(row["note"], "Wrong page")
        self.assertTrue(before <= datetime.fromisoformat(row["created_at"]) <= after)

    def test_keeps_earlier_reports(self):
        self.client.post("/api/reports", json=REPORT)
        self.client.post("/api/reports", json={**REPORT, "citations": [], "note": "Second"})
        self.assertEqual([r["note"] for r in self.rows()], ["Wrong page", "Second"])

    def test_rejects_missing_or_blank_note(self):
        for note, status in (("", 422), ("   ", 400), ("x" * 2001, 422)):
            with self.subTest(note=note[:5]):
                response = self.client.post("/api/reports", json={**REPORT, "note": note})
                self.assertEqual(response.status_code, status)
        self.assertFalse(self.db_path.exists())

    def test_returns_error_when_storage_fails(self):
        self.db_path.mkdir(parents=True)  # a directory cannot be opened as a database
        with patch("src.api.traceback.print_exc"):
            response = self.client.post("/api/reports", json=REPORT)
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.json()["detail"], "The report could not be saved.")


if __name__ == "__main__":
    unittest.main()
