from datetime import datetime

import requests
from groq import APIError

from fetch_news import article_url, fetch_topic
from sentiment import classify_mood
from summarizer import make_client, summarize
from utils import get_env

TOPICS = ("technology", "business", "science", "health")
STORIES_PER_TOPIC = 3


class DigestError(Exception):
    """An actionable failure suitable for the reader."""


def generate(topics):
    if not get_env("GROQ_API_KEY"):
        raise DigestError("Add GROQ_API_KEY to the bot’s .env file and restart the server to generate an edition.")
    client = make_client()
    stories = []
    seen = set()
    try:
        for topic in topics:
            for item in fetch_topic(topic, STORIES_PER_TOPIC)[:STORIES_PER_TOPIC]:
                url = article_url(item.get("url"))
                title = (item.get("title") or "").strip()
                if not url or url in seen or not title or title == "[Removed]":
                    continue
                seen.add(url)
                excerpt = (item.get("description") or "").strip()
                summary, points = summarize(client, title, excerpt)
                mood, _ = classify_mood(summary)
                stories.append({"category": topic, "title": title, "url": url,
                                "source": item.get("source") or "News source", "summary": summary,
                                "points": points, "mood": mood, "headline_only": not bool(excerpt)})
    except requests.RequestException as error:
        raise DigestError("The news feed could not be reached. Try generating again.") from error
    except (APIError, ValueError) as error:
        raise DigestError("Groq could not complete this edition. Check the API key and quota, then retry.") from error
    finally:
        client.close()
    if not stories:
        raise DigestError("No stories were available for these topics. Try another selection.")
    return {"created_at": datetime.now().astimezone().isoformat(timespec="seconds"),
            "topics": list(topics), "stories": stories}
