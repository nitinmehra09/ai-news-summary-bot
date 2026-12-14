# Dispatch

Dispatch is a personal news desk for technology, business, science and health. Choose topics, generate a briefing, read the stories, and preview the exact newsletter you can send through Gmail. Each completed dashboard edition is saved locally in SQLite and can be reopened or emailed again.

## Run the dashboard

Use Python 3.10+ and Node.js 22.12+. From the repository root on Windows:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r ".\AI News Summary And Mood Analysis Bot\requirements.txt"
Copy-Item ".\AI News Summary And Mood Analysis Bot\.env.example" ".\AI News Summary And Mood Analysis Bot\.env"
npm.cmd --prefix frontend ci
npm.cmd --prefix frontend run build
.\.venv\Scripts\python.exe -m uvicorn api:app --app-dir ".\AI News Summary And Mood Analysis Bot" --host 127.0.0.1 --port 8000
```

On macOS or Linux, use `.venv/bin/python`, `cp` and `npm` for the corresponding commands. Create the local `.env` file once and enter your settings there. Restart the Python server after changing settings.

Open [the briefing desk](http://127.0.0.1:8000). Select at least one topic and choose **Generate digest**. In the reader, a headline opens the original source. **Preview email** shows the whole saved edition, including stories hidden by the current topic filter. **Archive** lets you reopen an edition by date or topic.

| Local setting | Purpose |
| --- | --- |
| `GROQ_API_KEY` | Required for new editions. Dispatch uses Groq's `openai/gpt-oss-20b` model. |
| `NEWSAPI_KEY` | Optional. With a key, the bot tries NewsAPI top headlines first, then Google News RSS if the feed fails or is empty. Without a key it reads RSS directly. |
| `GMAIL_EMAIL` | Gmail sender address. Required for email delivery. |
| `GMAIL_APP_PASSWORD` | App password for the sender account. Required for email delivery. |
| `DISPATCH_DB` | Optional path to the SQLite file. The default is `data/dispatch.sqlite3` in the Python application folder. |

The browser and API run on the same local origin. This version is for one person on their own computer. The archive can be read without provider credentials. Use the Gmail address and app password only in the local environment.

## How an edition is made

1. The backend requests up to three headlines per selected topic, filters unusable links, and removes duplicate URLs.
2. Groq turns the headline and available publisher excerpt into a short summary and key points. RSS stories carry a **Headline only** label.
3. VADER scores the tone of the summary as positive, neutral or negative. The completed edition is written to SQLite in one transaction.
4. The React reader and Jinja email template use the same saved edition. Previewing, filtering and sending reuse that edition. The send endpoint records a request ID so repeating the same successful delivery request does not send it twice.
5. Gmail acceptance confirms the handoff to SMTP. If the connection drops during delivery, check the sender's Sent folder before trying a new delivery.

## Development and tests

Start the API using the command above. Run `npm --prefix frontend run dev` from the repository root for the Vite development server. Its `/api` proxy targets port 8000. The production build is served directly by FastAPI.

The Playwright suite starts the real API and built frontend against a temporary SQLite database. It substitutes predictable responses for the news, Groq and mail providers. It covers generation, deduplication, source links, reading on mobile, archive filtering, email previews, delivery retries and failed generation.

```powershell
cd frontend
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd test
```

For an installed Microsoft Edge browser, set `DISPATCH_BROWSER=msedge` instead of downloading Chromium. The test launcher looks for Python in the repository's `.venv`. Set `DISPATCH_PYTHON` to use a different interpreter.

## Command-line newsletter

The original interactive entry point is available with the same provider settings. It prompts for one recipient, builds an edition from all four topics and sends it immediately.

```powershell
.\.venv\Scripts\python.exe ".\AI News Summary And Mood Analysis Bot\main.py"
```

Developed by **Nitin Mehra** as a B.Tech CSE capstone project. MIT License.
