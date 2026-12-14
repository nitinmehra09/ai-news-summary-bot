import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Circle,
  Cpu,
  FlaskConical,
  HeartPulse,
  Inbox,
  LoaderCircle,
  Mail,
  Newspaper,
  Plus,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/dm-sans/latin-700.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./style.css";

const topics = {
  technology: Cpu,
  business: BriefcaseBusiness,
  science: FlaskConical,
  health: HeartPulse,
};
const names = Object.keys(topics);
const titleCase = (value) => value.charAt(0).toUpperCase() + value.slice(1);
const longDate = (date) =>
  new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);
const dateOf = (edition) =>
  new Date(edition.created_at.slice(0, 10) + "T12:00:00");
const dayOf = (edition) =>
  dateOf(edition).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
const getRoute = () => window.location.hash.slice(1) || "desk";

async function api(path, body, signal) {
  const options = body
    ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }
    : {};
  const response = await fetch("/api/editions" + path, { ...options, signal });
  if (!response.ok) {
    const result = await response.json().catch(() => ({}));
    const error = new Error(
      typeof result.detail === "string"
        ? result.detail
        : "The request could not be completed. Check your input and retry.",
    );
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function Header({ route }) {
  return (
    <header className="site-header">
      <div className="frame header-inner">
        <a className="brand" href="#desk">
          <span className="brand-mark">
            <Newspaper aria-hidden="true" size={20} />
          </span>
          Dispatch<span className="brand-stop">.</span>
        </a>
        <nav aria-label="Main navigation">
          <a
            href="#desk"
            aria-current={route !== "archive" ? "page" : undefined}
          >
            <BookOpen size={16} />
            Briefing desk
          </a>
          <a
            href="#archive"
            aria-current={route === "archive" ? "page" : undefined}
          >
            <Archive size={16} />
            Archive
          </a>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="hero-copy">
        <span className="kicker">
          <i />
          {longDate(new Date())}
        </span>
        <h1>
          The Daily{" "}
          <em>
            Brief<span>.</span>
          </em>
        </h1>
        <p>
          Your personal news edition. Choose your topics, read the headlines,
          and send a copy to your inbox.
        </p>
      </div>
      <img
        className="hero-image"
        src="/dispatch-paper.webp"
        alt="A folded Dispatch newspaper and an orange pencil"
      />
    </section>
  );
}

function EditionRows({ editions }) {
  return (
    <div className="edition-list">
      {editions.map((e) => (
        <a href={"#edition/" + e.id} key={e.id} className="edition-row">
          <div>
            <strong>{dayOf(e)}</strong>
            <small>
              Edition {e.id} · {e.story_count}{" "}
              {e.story_count === 1 ? "story" : "stories"}
            </small>
          </div>
          <ChevronRight size={16} />
        </a>
      ))}
    </div>
  );
}

function Desk({ history, loading, busy, error, onGenerate }) {
  const [selected, setSelected] = useState(names);
  function toggle(topic) {
    setSelected((prev) =>
      prev.includes(topic)
        ? prev.filter((t) => t !== topic)
        : names.filter((t) => t === topic || prev.includes(t)),
    );
  }
  return (
    <>
      <Hero />
      <div className="desk-grid">
        <section className="builder panel">
          <p className="section-label">
            <SlidersHorizontal />
            Edition builder
          </p>
          <h2>Build your briefing</h2>
          <p className="muted">Pick the topics you want in this edition.</p>
          <fieldset className="topic-picks" disabled={busy}>
            <legend className="sr">Topics to include</legend>
            {names.map((t) => {
              const Icon = topics[t];
              const active = selected.includes(t);
              return (
                <button
                  type="button"
                  aria-pressed={active}
                  className={"pick " + (active ? "selected" : "")}
                  key={t}
                  onClick={() => toggle(t)}
                >
                  <Icon className="topic-icon" size={20} />
                  <span>{titleCase(t)}</span>
                  {active ? <Check size={15} /> : <Plus size={15} />}
                </button>
              );
            })}
          </fieldset>
          <div className="builder-action">
            <button
              className="primary"
              onClick={() => onGenerate(selected)}
              disabled={!selected.length || busy}
            >
              {busy ? <LoaderCircle className="spin" /> : <Sparkles />}
              {busy ? "Generating edition…" : "Generate digest"}
            </button>
            <span className="meta">Up to {selected.length * 3} stories</span>
          </div>
          {busy && (
            <p className="notice" role="status">
              Fetching headlines and summarizing your selected topics…
            </p>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>
        <aside className="recent panel">
          <p className="section-label">
            <Archive />
            From the archive
          </p>
          <h2>Recent editions</h2>
          {loading ? (
            <p role="status">Loading editions…</p>
          ) : history.length ? (
            <EditionRows editions={history.slice(0, 3)} />
          ) : (
            <div className="empty-recent">
              <Inbox size={27} />
              <strong>No editions yet</strong>
              <p>Your saved briefings will appear here.</p>
            </div>
          )}
          <a className="text-link" href="#archive">
            Open archive <ArrowRight size={15} />
          </a>
        </aside>
      </div>
    </>
  );
}

function ArchivePage({ editions, loading }) {
  const [topic, setTopic] = useState("");
  const [day, setDay] = useState("");
  const visible = editions.filter(
    (e) =>
      (!topic || e.topics.includes(topic)) &&
      (!day || e.created_at.slice(0, 10) === day),
  );
  return (
    <section className="inner-page">
      <p className="kicker">
        <i />
        Saved editions
      </p>
      <h1>
        The{" "}
        <em>
          Archive<span>.</span>
        </em>
      </h1>
      <div className="filterbar">
        <label>
          Topic
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">All topics</option>
            {names.map((t) => (
              <option value={t} key={t}>
                {titleCase(t)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Date
          <input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
          />
        </label>
        {(topic || day) && (
          <button
            className="text-button"
            onClick={() => {
              setDay("");
              setTopic("");
            }}
          >
            Clear filters
          </button>
        )}
      </div>
      {loading ? (
        <p role="status">Loading editions…</p>
      ) : visible.length ? (
        <EditionRows editions={visible} />
      ) : (
        <div className="empty-wide">
          <Archive />
          <h2>
            {editions.length ? "No matching editions" : "Your archive is empty"}
          </h2>
          <p>
            {editions.length
              ? "Try another date or topic."
              : "Generate your first digest to save an edition here."}
          </p>
          {!editions.length && (
            <a className="text-link" href="#desk">
              Go to briefing desk <ArrowRight size={16} />
            </a>
          )}
        </div>
      )}
    </section>
  );
}

function EmailPreview({ edition, close }) {
  const dialog = useRef(null);
  const [recipient, setRecipient] = useState("");
  const [status, setStatus] = useState("ready");
  const [error, setError] = useState("");
  useEffect(() => {
    const el = dialog.current;
    el.showModal();
    return () => el.close();
  }, []);
  async function send(event) {
    event.preventDefault();
    if (status !== "ready") return;
    setError("");
    setStatus("sending");
    const address = recipient.trim();
    const key = "dispatch-delivery/" + edition.id + "/" + address;
    try {
      const id = sessionStorage.getItem(key) || crypto.randomUUID();
      sessionStorage.setItem(key, id);
      await api("/" + edition.id + "/send", {
        recipient: address,
        request_id: id,
      });
      sessionStorage.removeItem(key);
      setStatus("sent");
    } catch (e) {
      setError(e.message);
      setStatus(e.status === 409 ? "unconfirmed" : "ready");
    }
  }
  function resetDelivery() {
    sessionStorage.removeItem(
      "dispatch-delivery/" + edition.id + "/" + recipient.trim(),
    );
    setError("");
    setStatus("ready");
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        if (status === "sending") e.preventDefault();
        else close();
      }}
      aria-labelledby="preview-title"
    >
      <div className="modal-head">
        <div>
          <p className="section-label">
            <Mail />
            Edition {edition.id}
          </p>
          <h2 id="preview-title">Email preview</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Close preview"
          onClick={close}
          disabled={status === "sending"}
        >
          <X />
        </button>
      </div>
      <iframe
        title="Newsletter preview"
        sandbox=""
        src={"/api/editions/" + edition.id + "/preview"}
      />
      <form onSubmit={send}>
        <label>
          Recipient email
          <input
            type="email"
            autoComplete="email"
            required
            value={recipient}
            disabled={status !== "ready"}
            placeholder="you@example.com"
            onChange={(e) => setRecipient(e.target.value)}
          />
        </label>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {status === "unconfirmed" ? (
          <button type="button" className="text-button" onClick={resetDelivery}>
            I checked Sent. Start a new delivery.
          </button>
        ) : status === "sent" ? (
          <p className="success" role="status">
            <Check size={16} /> Gmail accepted this edition for {recipient}.
          </p>
        ) : (
          <button className="primary" disabled={status === "sending"}>
            {status === "sending" ? (
              <LoaderCircle className="spin" />
            ) : (
              <Mail />
            )}
            {status === "sending" ? "Sending…" : "Send this digest"}
          </button>
        )}
      </form>
    </dialog>
  );
}

function Reader({ id }) {
  const [edition, setEdition] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [preview, setPreview] = useState(false);
  useEffect(() => {
    const ac = new AbortController();
    api("/" + id, null, ac.signal)
      .then(setEdition)
      .catch((e) => {
        if (!ac.signal.aborted) setError(e.message);
      });
    return () => ac.abort();
  }, [id]);
  if (error)
    return (
      <div className="inner-page">
        <p role="alert" className="error">
          {error}
        </p>
        <a href="#archive">Open archive</a>
      </div>
    );
  if (!edition)
    return (
      <p className="inner-page" role="status">
        Opening edition…
      </p>
    );
  return (
    <section className="reader inner-page">
      <a className="text-link back" href="#archive">
        <ArrowLeft size={15} /> All editions
      </a>
      <p className="kicker">
        <i />
        Edition {edition.id} &nbsp; / &nbsp; {dayOf(edition)}
      </p>
      <div className="reader-head">
        <h1>
          The Daily{" "}
          <em>
            Brief<span>.</span>
          </em>
        </h1>
        <button className="primary" onClick={() => setPreview(true)}>
          <Mail />
          Preview email
        </button>
      </div>
      <div className="reader-filters" aria-label="Filter stories">
        {["", ...edition.topics].map((t) => (
          <button
            aria-pressed={filter === t}
            key={t}
            onClick={() => setFilter(t)}
          >
            {t ? titleCase(t) : "All stories"}
            {!t && " (" + edition.story_count + ")"}
          </button>
        ))}
      </div>
      <div className="stories">
        {edition.stories
          .filter((s) => !filter || s.category === filter)
          .map((s) => (
            <article className="story" key={s.url}>
              <div className="story-meta">
                <b>{s.category}</b>
                <span>{s.source}</span>
              </div>
              <h2>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.title} <ArrowUpRight size={17} />
                </a>
              </h2>
              <p>{s.summary}</p>
              {s.points?.length > 0 && (
                <details>
                  <summary>Key points</summary>
                  <ul>
                    {s.points.map((point, i) => (
                      <li key={i}>{point}</li>
                    ))}
                  </ul>
                </details>
              )}
              <div className="story-foot">
                <span className={"tone " + s.mood.toLowerCase()}>
                  <Circle size={7} fill="currentColor" />
                  {s.mood} tone
                </span>
                {s.headline_only && <small>Headline only</small>}
              </div>
            </article>
          ))}
      </div>
      {filter && !edition.stories.some((s) => s.category === filter) && (
        <p>No stories were available for this topic in this edition.</p>
      )}
      {preview && (
        <EmailPreview edition={edition} close={() => setPreview(false)} />
      )}
    </section>
  );
}

function App() {
  const [route, setRoute] = useState(getRoute);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const change = () => {
      setRoute(getRoute());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    const ac = new AbortController();
    api("", null, ac.signal)
      .then((data) => {
        setHistory(data);
        setHistoryError("");
      })
      .catch((e) => {
        if (!ac.signal.aborted)
          setHistoryError("Could not load the archive. " + e.message);
      })
      .finally(() => {
        if (!ac.signal.aborted) setLoading(false);
      });
    return () => ac.abort();
  }, [route]);
  async function generate(selection) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const edition = await api("", { topics: selection });
      window.location.hash = "edition/" + edition.id;
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const reader = /^edition\/(\d+)$/.exec(route);
  return (
    <>
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("content").focus();
        }}
      >
        Skip to content
      </a>
      <Header route={route} />
      <main id="content" className="frame main" tabIndex="-1">
        {historyError && (
          <p role="alert" className="error">
            {historyError}
          </p>
        )}
        {reader ? (
          <Reader key={reader[1]} id={reader[1]} />
        ) : route === "archive" ? (
          <ArchivePage editions={history} loading={loading} />
        ) : (
          <Desk
            history={history}
            loading={loading}
            busy={busy}
            error={error}
            onGenerate={generate}
          />
        )}
      </main>
      <footer className="frame">
        <span className="footer-name">Dispatch.</span>
        <span>Personal news desk</span>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
