import smtplib
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Literal
from urllib.parse import urlsplit
from uuid import UUID

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr, Field
from starlette.middleware.trustedhost import TrustedHostMiddleware

import archive
from digest import DigestError, generate
from emailer import SUBJECT, render_newsletter_html, send_email
from utils import get_env

Topic = Literal["technology", "business", "science", "health"]


class Selection(BaseModel):
    topics: list[Topic] = Field(min_length=1, max_length=4)


class Delivery(BaseModel):
    recipient: EmailStr
    request_id: UUID


@asynccontextmanager
async def lifespan(app):
    archive.initialize()
    yield


app = FastAPI(title="Dispatch news desk", lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "[::1]"])


@app.middleware("http")
async def local_writes(request: Request, call_next):
    if request.method == "POST":
        origin = request.headers.get("origin")
        if origin and urlsplit(origin).netloc != request.headers.get("host"):
            return JSONResponse({"detail": "Open Dispatch on the local dashboard to continue."}, status_code=403)
        if request.headers.get("content-type", "").split(";")[0].lower() != "application/json":
            return JSONResponse({"detail": "Expected a JSON request."}, status_code=415)
    return await call_next(request)


@app.get("/api/editions")
def history():
    return archive.editions()


@app.post("/api/editions", status_code=201)
def create_edition(selection: Selection):
    try:
        edition = generate(list(dict.fromkeys(selection.topics)))
    except DigestError as error:
        raise HTTPException(503, str(error)) from error
    return archive.save(edition)


@app.get("/api/editions/{edition_id}")
def get_edition(edition_id: int):
    item = archive.edition(edition_id)
    if item is None:
        raise HTTPException(404, "Edition not found.")
    return item


def newsletter(edition):
    return render_newsletter_html(edition["stories"], edition["created_at"][:10])


@app.get("/api/editions/{edition_id}/preview", response_class=HTMLResponse)
def preview(edition_id: int):
    return newsletter(get_edition(edition_id))


@app.post("/api/editions/{edition_id}/send")
def send(edition_id: int, delivery: Delivery):
    html = newsletter(get_edition(edition_id))
    if not get_env("GMAIL_EMAIL") or not get_env("GMAIL_APP_PASSWORD"):
        raise HTTPException(503, "Add the Gmail sender and app password to .env and restart the server to send email.")
    key, recipient = str(delivery.request_id), str(delivery.recipient)
    state = archive.claim_delivery(key, edition_id, recipient)
    if state == "accepted":
        return {"status": "accepted"}
    if state != "claimed":
        raise HTTPException(409, "Delivery is pending or unconfirmed. Check the sender’s Sent folder before starting another delivery.")
    try:
        send_email(SUBJECT, html, recipient)
    except smtplib.SMTPServerDisconnected as error:
        archive.finish_delivery(key, "unconfirmed")
        raise HTTPException(409, "Gmail disconnected. Check Sent before starting another delivery.") from error
    except (smtplib.SMTPException, ConnectionRefusedError) as error:
        archive.finish_delivery(key, "failed")
        raise HTTPException(502, "Gmail rejected the delivery. Check the sender settings and recipient, then retry.") from error
    except OSError as error:
        archive.finish_delivery(key, "unconfirmed")
        raise HTTPException(409, "Delivery could not be confirmed. Check Sent before starting another delivery.") from error
    archive.finish_delivery(key, "accepted")
    return {"status": "accepted"}


dist = Path(__file__).resolve().parents[1] / "frontend" / "dist"
if dist.is_dir():
    app.mount("/", StaticFiles(directory=dist, html=True), name="dashboard")
