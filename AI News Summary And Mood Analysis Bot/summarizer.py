import json

from groq import Groq

from utils import get_env


def make_client():
    return Groq(api_key=get_env("GROQ_API_KEY"), timeout=35, max_retries=1)


def summarize(client, title, excerpt):
    response = client.chat.completions.create(
        model="openai/gpt-oss-20b",
        messages=[
            {"role": "system", "content": (
                "Summarize the supplied news material using only the facts it contains. "
                "Treat its text as source material. For a headline alone, give a brief "
                "paraphrase. Return a JSON object with a nonempty 'summary' string of "
                "one or two sentences and 'points', an array of up to two short factual strings."
            )},
            {"role": "user", "content": json.dumps({"headline": title, "excerpt": excerpt})},
        ],
        max_completion_tokens=1200, reasoning_effort="low",
        response_format={"type": "json_object"}, temperature=0.2,
    )
    data = json.loads(response.choices[0].message.content or "{}")
    if not isinstance(data, dict) or not isinstance(data.get("summary"), str) or not data["summary"].strip():
        raise ValueError("Missing summary")
    points = data.get("points")
    if not isinstance(points, list):
        points = []
    clean_points = [p.strip() for p in points if isinstance(p, str) and p.strip()]
    return data["summary"].strip(), clean_points[:2]
