import smtplib

from digest import TOPICS, DigestError, generate
from emailer import SUBJECT, render_newsletter_html, send_email
from utils import get_env


def main():
    recipient = input("Enter recipient email: ").strip()
    if not get_env("GMAIL_EMAIL") or not get_env("GMAIL_APP_PASSWORD"):
        raise SystemExit("Set GMAIL_EMAIL and GMAIL_APP_PASSWORD in .env to send the newsletter.")
    try:
        edition = generate(TOPICS)
        html = render_newsletter_html(edition["stories"], edition["created_at"][:10])
        send_email(SUBJECT, html, recipient)
    except (DigestError, smtplib.SMTPException, OSError) as error:
        raise SystemExit(str(error)) from error
    print("Sent newsletter.")


if __name__ == "__main__":
    main()
