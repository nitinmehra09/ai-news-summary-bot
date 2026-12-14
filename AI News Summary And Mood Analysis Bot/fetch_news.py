from urllib.parse import urlsplit

import requests
from bs4 import BeautifulSoup

from utils import get_env


def article_url(value):
    if not isinstance(value, str):
        return ""
    try:
        parts = urlsplit(value)
        if parts.scheme in {"https", "http"} and parts.hostname and not parts.username:
            return value
    except ValueError:
        pass
    return ""


def fetch_from_newsapi(query=None, category=None, page_size=10):
    params = {"pageSize": page_size, "language": "en"}
    if category:
        params["category"] = category
    if query:
        params["q"] = query
    response = requests.get(
        "https://newsapi.org/v2/top-headlines", params=params,
        headers={"X-Api-Key": get_env("NEWSAPI_KEY")}, timeout=15,
    )
    response.raise_for_status()
    return [
        {"title": a.get("title"), "description": a.get("description") or a.get("content"),
         "url": a.get("url"), "source": (a.get("source") or {}).get("name")}
        for a in response.json().get("articles", [])
    ]


def fetch_from_rss(topic="technology", limit=10):
    response = requests.get("https://news.google.com/rss/search",
                            params={"q": topic, "hl": "en-US", "gl": "US", "ceid": "US:en"},
                            timeout=15)
    response.raise_for_status()
    feed = BeautifulSoup(response.content, "xml")
    items = []
    for item in feed.find_all("item", limit=limit):
        title, link, source = item.find("title"), item.find("link"), item.find("source")
        if title and link:
            items.append({"title": title.get_text(strip=True), "url": link.get_text(strip=True),
                          "source": source.get_text(strip=True) if source else "", "description": ""})
    return items


def fetch_topic(topic, limit):
    if get_env("NEWSAPI_KEY"):
        try:
            articles = fetch_from_newsapi(category=topic, page_size=limit)
            if articles:
                return articles
        except (requests.RequestException, ValueError):
            pass
    return fetch_from_rss(topic=topic, limit=limit)
