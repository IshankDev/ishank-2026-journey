"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { formatDate, formatNumber, geminiArchive } from "@/lib/archive";
import { allTags, datedArticles, monthCounts, type TopicArticle } from "@/lib/topics";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function matches(
  article: TopicArticle,
  query: string,
  theme: string,
  tag: string,
) {
  const haystack = `${article.title} ${article.description} ${article.tags.join(" ")}`.toLowerCase();
  if (query && !haystack.includes(query.toLowerCase())) return false;
  if (theme && article.theme !== theme) return false;
  if (tag && !article.tags.includes(tag)) return false;
  return true;
}

export default function TopicsApp() {
  const articles = useMemo(() => datedArticles(), []);
  const tags = useMemo(() => allTags(articles), [articles]);
  const [view, setView] = useState<"list" | "timeline" | "clusters">("list");
  const [query, setQuery] = useState("");
  const [theme, setTheme] = useState("");
  const [tag, setTag] = useState("");
  const [zoom, setZoom] = useState(1);
  const [active, setActive] = useState<TopicArticle | null>(null);

  const filtered = articles.filter((article) => matches(article, query, theme, tag));
  const counts = monthCounts(filtered);
  const themes = geminiArchive.themes;

  return (
    <div className="topics-page">
      <header className="topics-top">
        <div>
          <p className="eyebrow">Ishank&apos;s 2026</p>
          <h1>Every topic I covered in 2026</h1>
          <p className="narrator">
            {formatNumber(articles.length)} articles from DEV and Medium, deduped by
            title. Posts without a real date or link are left out. The month list below
            runs January through December; dated writing in this archive starts in
            September.
          </p>
        </div>
        <nav>
          <Link href="/">Back to the journey</Link>
        </nav>
      </header>

      <div className="topics-toolbar">
        <div className="view-toggle" role="tablist" aria-label="Topic views">
          <button
            type="button"
            role="tab"
            aria-selected={view === "list"}
            className={view === "list" ? "btn" : "btn ghost dark"}
            onClick={() => setView("list")}
          >
            Month list
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "timeline"}
            className={view === "timeline" ? "btn" : "btn ghost dark"}
            onClick={() => setView("timeline")}
          >
            Timeline
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "clusters"}
            className={view === "clusters" ? "btn" : "btn ghost dark"}
            onClick={() => setView("clusters")}
          >
            Topic clusters
          </button>
        </div>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search titles, tags, notes"
          aria-label="Search articles"
        />
        <select value={theme} onChange={(event) => setTheme(event.target.value)} aria-label="Filter by theme">
          <option value="">All themes</option>
          {themes.map((item) => (
            <option key={item.name} value={item.name}>
              {item.name} ({articles.filter((article) => article.theme === item.name).length})
            </option>
          ))}
        </select>
        <select value={tag} onChange={(event) => setTag(event.target.value)} aria-label="Filter by tag">
          <option value="">All tags</option>
          {tags.map((item) => (
            <option key={item} value={item}>
              {item} ({articles.filter((article) => article.tags.includes(item)).length})
            </option>
          ))}
        </select>
      </div>

      <div className="count-row">
        {MONTHS.map((label, index) => (
          <a
            key={label}
            className="pill"
            href={`#topics-month-${index + 1}`}
            onClick={(event) => {
              event.preventDefault();
              setView("list");
              window.setTimeout(() => {
                document
                  .getElementById(`topics-month-${index + 1}`)
                  ?.scrollIntoView({ block: "start" });
              }, 0);
            }}
          >
            {label} {counts[String(index + 1)] || 0}
          </a>
        ))}
      </div>
      {themes.length ? (
        <div className="count-row">
          {themes.map((item) => (
            <button
              key={item.name}
              type="button"
              className="pill"
              onClick={() => setTheme(item.name === theme ? "" : item.name)}
            >
              {item.name} {articles.filter((article) => article.theme === item.name).length}
            </button>
          ))}
        </div>
      ) : (
        <p className="empty-note">
          Gemini theme clusters appear here after the build-time narration script is run.
          The timeline still shows every dated article.
        </p>
      )}

      {view === "list" ? (
        <section className="month-list-wrap" aria-label="Article topics by month">
          {MONTH_NAMES.map((name, index) => {
            const monthArticles = filtered.filter(
              (article) => Number(article.publishedAt.slice(5, 7)) === index + 1,
            );
            return (
              <article className="month-list" id={`topics-month-${index + 1}`} key={name}>
                <header>
                  <p className="eyebrow">{name} 2026</p>
                  <h2>
                    {monthArticles.length}{" "}
                    {monthArticles.length === 1 ? "article" : "articles"}
                  </h2>
                </header>
                {monthArticles.length ? (
                  <ol>
                    {monthArticles.map((article) => (
                      <li key={String(article.id)}>
                        <a href={article.url} target="_blank" rel="noreferrer">
                          <time dateTime={article.publishedAt.slice(0, 10)}>
                            {formatDate(article.publishedAt)}
                          </time>
                          <strong>{article.title}</strong>
                        </a>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="empty-note">
                    {query || theme || tag
                      ? "No matching articles this month."
                      : "No dated articles were published this month."}
                  </p>
                )}
              </article>
            );
          })}
        </section>
      ) : view === "timeline" ? (
        <section className="timeline-wrap">
          <label className="zoom">
            Zoom
            <input
              type="range"
              min="1"
              max="2.4"
              step="0.1"
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
            />
          </label>
          <div className="timeline-track" style={{ width: `${zoom * 100}%` }}>
            {MONTHS.map((label, index) => {
              const monthArticles = filtered.filter(
                (article) => Number(article.publishedAt.slice(5, 7)) === index + 1,
              );
              return (
                <div className="timeline-month" key={label}>
                  <p className="eyebrow">{label}</p>
                  <div className="timeline-dots">
                    {monthArticles.map((article) => (
                      <button
                        key={String(article.id)}
                        type="button"
                        className="dot"
                        onMouseEnter={() => setActive(article)}
                        onFocus={() => setActive(article)}
                        onClick={() => setActive(article)}
                        aria-label={`${article.title}, ${formatDate(article.publishedAt)}`}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {active ? (
            <article className="timeline-detail">
              <p className="eyebrow">{formatDate(active.publishedAt)}</p>
              <h2>{active.title}</h2>
              <p>{active.description}</p>
              <div className="card-meta">
                <span>{active.wordCount} words</span>
                {active.readingTimeMinutes ? <span>{active.readingTimeMinutes} min</span> : null}
                {active.theme ? <span>{active.theme}</span> : null}
                <span>{active.tags.join(" · ")}</span>
              </div>
              <div className="footer-links">
                <a href={active.url} target="_blank" rel="noreferrer">
                  Read on DEV
                </a>
                {active.mediumUrl ? (
                  <a href={active.mediumUrl} target="_blank" rel="noreferrer">
                    Medium
                  </a>
                ) : null}
              </div>
            </article>
          ) : (
            <p className="empty-note">Hover or tap a dot to see the article.</p>
          )}
        </section>
      ) : (
        <section className="cluster-wrap">
          {themes.length ? (
            themes
              .filter((item) => !theme || item.name === theme)
              .map((item) => {
                const themeArticles = filtered
                  .filter((article) => article.theme === item.name)
                  .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
                return (
                  <article className="swimlane" key={item.name}>
                    <header>
                      <h2>{item.name}</h2>
                      <p>{item.arc || item.summary}</p>
                    </header>
                    <div className="swim-track">
                      {themeArticles.map((article, index) => (
                        <a
                          key={String(article.id)}
                          className="card"
                          href={article.url}
                          target="_blank"
                          rel="noreferrer"
                          style={{ animationDelay: `${index * 60}ms` }}
                        >
                          <p className="eyebrow">{formatDate(article.publishedAt)}</p>
                          <h3>{article.title}</h3>
                          <p>{article.description}</p>
                          <div className="card-meta">
                            <span>{article.wordCount} words</span>
                          </div>
                        </a>
                      ))}
                    </div>
                  </article>
                );
              })
          ) : (
            <p className="empty-note">
              Topic clusters need the committed Gemini output. Use the timeline to browse
              every article in the meantime.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
