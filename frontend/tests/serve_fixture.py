"""Serve the built app against an isolated archive and deterministic provider responses."""
import json
import os
import smtplib
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import Mock

import uvicorn

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "AI News Summary And Mood Analysis Bot"))

import api
import digest
from fastapi import FastAPI

if not (root / "frontend/dist/index.html").is_file():
    raise SystemExit("Build the frontend before running browser tests.")

mail = []
attempts = set()


def fetch(topic, limit):
    return [
        {"title": topic.title() + " fixture headline", "source": "Test wire",
         "description": "", "url": "https://example.org/" + topic},
        {"title": "Shared fixture headline", "source": "Test wire",
         "description": "A publisher excerpt.", "url": "https://example.org/shared"},
        {"title": "Invalid source", "url": "data:text/plain,test"},
    ]


def completion(**kwargs):
    material = json.loads(kwargs["messages"][1]["content"])
    if material["headline"].startswith("Health"):
        raise ValueError("Simulated invalid provider response")
    content = json.dumps({"summary": material["headline"] + " <script>fixture</script>", "points": ["First point"]})
    return SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])


def send(subject, html, recipient):
    if recipient == "retry@example.org" and recipient not in attempts:
        attempts.add(recipient)
        raise smtplib.SMTPRecipientsRefused({})
    mail.append({"recipient": recipient, "html": html, "subject": subject})


client = Mock()
client.chat.completions.create.side_effect = completion
digest.fetch_topic = fetch
digest.make_client = lambda: client
api.send_email = send

# Keep fixture-only endpoints outside the production app.
app = FastAPI(lifespan=api.lifespan)


@app.get("/__test__/mail")
def outbox():
    return mail


app.mount("/", api.app)
if __name__ == "__main__":
    with TemporaryDirectory() as directory:
        os.environ.update(DISPATCH_DB=str(Path(directory) / "test.sqlite3"),
                          GROQ_API_KEY="fixture", GMAIL_EMAIL="sender@example.org",
                          GMAIL_APP_PASSWORD="fixture")
        uvicorn.run(app, host="127.0.0.1", port=8843, log_level="warning")
