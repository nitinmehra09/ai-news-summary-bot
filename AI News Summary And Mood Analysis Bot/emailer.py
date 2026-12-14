import smtplib
import ssl
from email.message import EmailMessage
from pathlib import Path

from jinja2 import Environment, FileSystemLoader, select_autoescape

from utils import get_env

SUBJECT = "Your AI Daily News Digest"
templates = Environment(loader=FileSystemLoader(Path(__file__).parent / "templates"),
                        autoescape=select_autoescape(["html"]))


def render_newsletter_html(articles, date_str):
    return templates.get_template("newsletter_template.html").render(articles=articles, date=date_str)


def send_email(subject, body_html, to_email):
    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = get_env("GMAIL_EMAIL")
    message["To"] = to_email
    message.set_content(body_html, subtype="html")
    with smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=25, context=ssl.create_default_context()) as server:
        server.login(get_env("GMAIL_EMAIL"), get_env("GMAIL_APP_PASSWORD").replace(" ", ""))
        server.send_message(message)
