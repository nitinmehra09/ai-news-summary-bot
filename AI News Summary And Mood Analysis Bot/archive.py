import json
import sqlite3
from contextlib import contextmanager
from pathlib import Path

from utils import get_env


@contextmanager
def connection():
    default = Path(__file__).resolve().parent / "data" / "dispatch.sqlite3"
    path = Path(get_env("DISPATCH_DB", str(default)))
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()


def initialize():
    with connection() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS editions (
                id INTEGER PRIMARY KEY, created_at TEXT NOT NULL,
                topics TEXT NOT NULL, story_count INTEGER NOT NULL, stories TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS deliveries (
                request_id TEXT PRIMARY KEY, edition_id INTEGER NOT NULL,
                recipient TEXT NOT NULL, status TEXT NOT NULL
            );
        """)


def save(edition):
    stories = edition["stories"]
    with connection() as db:
        cursor = db.execute("INSERT INTO editions (created_at, topics, story_count, stories) VALUES (?,?,?,?)",
                            (edition["created_at"], json.dumps(edition["topics"]), len(stories), json.dumps(stories)))
        return {**edition, "id": cursor.lastrowid, "story_count": len(stories)}


def unpack(row):
    item = dict(row)
    item["topics"] = json.loads(item["topics"])
    if "stories" in item:
        item["stories"] = json.loads(item["stories"])
    return item


def editions():
    with connection() as db:
        return [unpack(r) for r in db.execute("SELECT id, created_at, topics, story_count FROM editions ORDER BY id DESC")]


def edition(edition_id):
    with connection() as db:
        row = db.execute("SELECT * FROM editions WHERE id=?", (edition_id,)).fetchone()
        return unpack(row) if row else None


def claim_delivery(request_id, edition_id, recipient):
    with connection() as db:
        added = db.execute("INSERT INTO deliveries VALUES (?, ?, ?, 'sending') ON CONFLICT(request_id) DO NOTHING",
                           (request_id, edition_id, recipient))
        if added.rowcount:
            return "claimed"
        row = db.execute("SELECT * FROM deliveries WHERE request_id=?", (request_id,)).fetchone()
        if row["edition_id"] != edition_id or row["recipient"] != recipient:
            return "conflict"
        if row["status"] == "failed":
            db.execute("UPDATE deliveries SET status='sending' WHERE request_id=?", (request_id,))
            return "claimed"
        return row["status"]


def finish_delivery(request_id, status):
    with connection() as db:
        db.execute("UPDATE deliveries SET status=? WHERE request_id=?", (status, request_id))
