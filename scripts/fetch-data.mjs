#!/usr/bin/env node
/**
 * Refresh the 2026 archive from public sources.
 * DEV articles, Medium RSS (recent items, merged by title), GitHub profile data.
 */
import { writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outPath = join(root, "data", "year-2026.json");

const DEV_LIST =
  "https://dev.to/api/articles?username=ishank-dev&per_page=100";
const MEDIUM_RSS = "https://medium.com/feed/@ishank.iandroid";
const GH_USER = "https://api.github.com/users/IshankDev";
const GH_REPOS =
  "https://api.github.com/users/IshankDev/repos?per_page=100&sort=updated";
const GH_CONTRIB =
  "https://github-contributions-api.jogruber.de/v4/IshankDev?y=2026";
const GH_CONTRIB_HTML =
  "https://github.com/users/IshankDev/contributions?from=2026-01-01&to=2026-12-31";

const MONTHS = [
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": "ishank-2026-archive/1.0",
      Accept: "application/json",
      ...headers,
    },
  });
  if (!res.ok) {
    throw new Error(`${url} -> ${res.status}`);
  }
  return res.json();
}

async function fetchText(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": "ishank-2026-archive/1.0" },
  });
  if (!res.ok) {
    throw new Error(`${url} -> ${res.status}`);
  }
  return res.text();
}

async function fetchArticleBody(id) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const res = await fetch(`https://dev.to/api/articles/${id}`, {
      headers: {
        "User-Agent": "ishank-2026-archive/1.0",
        Accept: "application/json",
      },
    });
    if (res.status === 429) {
      await sleep(1500 * (attempt + 1));
      continue;
    }
    if (!res.ok) {
      throw new Error(`DEV article ${id} -> ${res.status}`);
    }
    return res.json();
  }
  throw new Error(`DEV article ${id} rate-limited`);
}

function normalizeTitle(title) {
  return title
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function wordCount(text) {
  return text
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .split(/\s+/)
    .filter(Boolean).length;
}

function parseMediumRss(xml) {
  const items = [];
  const blocks = xml.split("<item>").slice(1);
  for (const block of blocks) {
    const title = decode(
      (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) ||
        block.match(/<title>(.*?)<\/title>/) || [, ""])[1],
    );
    const link = (
      (block.match(/<link>(.*?)<\/link>/) || [, ""])[1] || ""
    ).split("?")[0];
    const pubDate = (block.match(/<pubDate>(.*?)<\/pubDate>/) || [, ""])[1];
    const content = decode(
      (block.match(
        /<content:encoded><!\[CDATA\[([\s\S]*?)\]\]><\/content:encoded>/,
      ) || [, ""])[1],
    );
    const tags = [...block.matchAll(/<category><!\[CDATA\[(.*?)\]\]><\/category>/g)].map(
      (m) => m[1],
    );
    items.push({
      title,
      url: link,
      publishedAt: pubDate ? new Date(pubDate).toISOString() : null,
      tags,
      wordCount: wordCount(content),
    });
  }
  return items;
}

function decode(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function parseContributionHtml(html) {
  const totalMatch = html.match(
    /id="js-contribution-activity-description"[\s\S]*?(\d+)\s+contributions/,
  );
  const tips = [
    ...html.matchAll(
      /<tool-tip[^>]*>\s*(No|\d+) contributions? on ([A-Za-z]+) (\d+)(?:st|nd|rd|th)\.\s*<\/tool-tip>/g,
    ),
  ];
  const monthIndex = Object.fromEntries(
    MONTHS.map((name, i) => [name, i + 1]),
  );
  const days = tips.map((m) => {
    const count = m[1] === "No" ? 0 : Number(m[1]);
    const month = monthIndex[m[2]];
    const day = Number(m[3]);
    const date = `2026-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return { date, count, level: count === 0 ? 0 : count < 3 ? 1 : count < 6 ? 2 : count < 10 ? 3 : 4 };
  });
  days.sort((a, b) => a.date.localeCompare(b.date));
  return {
    total: totalMatch ? Number(totalMatch[1]) : days.reduce((s, d) => s + d.count, 0),
    days,
    source: GH_CONTRIB_HTML,
  };
}

async function loadContributions() {
  try {
    const data = await fetchJson(GH_CONTRIB);
    const days = (data.contributions || []).filter((d) =>
      String(d.date).startsWith("2026"),
    );
    return {
      total: data.total?.["2026"] ?? days.reduce((s, d) => s + d.count, 0),
      days,
      source: GH_CONTRIB,
    };
  } catch (error) {
    console.warn("Contribution API failed, falling back to GitHub HTML:", error.message);
    const html = await fetchText(GH_CONTRIB_HTML);
    return parseContributionHtml(html);
  }
}

async function main() {
  console.log("Fetching DEV articles…");
  const list = await fetchJson(DEV_LIST);
  const articles = [];
  for (const item of list) {
    if (!String(item.published_at || "").startsWith("2026")) continue;
    const full = await fetchArticleBody(item.id);
    const body = full.body_markdown || "";
    articles.push({
      id: item.id,
      title: item.title,
      url: item.url,
      publishedAt: item.published_at,
      tags: item.tag_list || [],
      reactions: item.public_reactions_count || 0,
      comments: item.comments_count || 0,
      readingTimeMinutes: item.reading_time_minutes || 0,
      description: item.description || "",
      canonicalUrl: item.canonical_url || null,
      wordCount: body.split(/\s+/).filter(Boolean).length,
      sources: ["dev"],
      mediumUrl: null,
    });
    await sleep(250);
  }

  console.log("Fetching Medium RSS…");
  const mediumItems = parseMediumRss(await fetchText(MEDIUM_RSS));
  const byTitle = new Map(articles.map((a) => [normalizeTitle(a.title), a]));
  for (const item of mediumItems) {
    const match = byTitle.get(normalizeTitle(item.title));
    if (match) {
      match.mediumUrl = item.url;
      if (!match.sources.includes("medium")) match.sources.push("medium");
    } else if (item.publishedAt?.startsWith("2026")) {
      articles.push({
        id: `medium:${item.url}`,
        title: item.title,
        url: item.url,
        publishedAt: item.publishedAt,
        tags: item.tags,
        reactions: null,
        comments: null,
        readingTimeMinutes: null,
        description: "",
        canonicalUrl: item.url,
        wordCount: item.wordCount,
        sources: ["medium"],
        mediumUrl: item.url,
      });
    }
  }

  articles.sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));

  console.log("Fetching GitHub…");
  const [user, repos, contrib] = await Promise.all([
    fetchJson(GH_USER, { Accept: "application/vnd.github+json" }),
    fetchJson(GH_REPOS, { Accept: "application/vnd.github+json" }),
    loadContributions(),
  ]);

  const repos2026 = repos
    .filter((repo) => String(repo.created_at).startsWith("2026"))
    .map((repo) => ({
      name: repo.name,
      url: repo.html_url,
      description: repo.description,
      createdAt: repo.created_at,
      pushedAt: repo.pushed_at,
      stars: repo.stargazers_count,
      language: repo.language,
      fork: Boolean(repo.fork),
    }));

  const months = MONTHS.map((name, index) => {
    const month = index + 1;
    const key = `2026-${String(month).padStart(2, "0")}`;
    const monthArticles = articles.filter((a) => a.publishedAt.startsWith(key));
    const monthDays = contrib.days.filter((d) => d.date.startsWith(key));
    const monthRepos = repos2026.filter((r) => r.createdAt.startsWith(key));
    return {
      month,
      name,
      contributions: monthDays.reduce((s, d) => s + d.count, 0),
      activeDays: monthDays.filter((d) => d.count > 0).length,
      articles: monthArticles.map((a) => a.id),
      repos: monthRepos.map((r) => r.name),
      words: monthArticles.reduce((s, a) => s + (a.wordCount || 0), 0),
    };
  });

  const archive = {
    generatedAt: new Date().toISOString(),
    year: 2026,
    person: {
      name: "Ishank Choudhary",
      role: "Lead Software Architect",
      location: "Jaipur, India",
      site: "https://ishankdev.in/",
      github: "https://github.com/IshankDev",
      dev: "https://dev.to/ishank-dev",
      medium: "https://medium.com/@ishank.iandroid",
      x: "https://x.com/IshankDev",
    },
    sources: {
      dev: DEV_LIST,
      medium: MEDIUM_RSS,
      githubUser: GH_USER,
      githubRepos: GH_REPOS,
      githubContributions: contrib.source,
    },
    totals: {
      articles: articles.length,
      words: articles.reduce((s, a) => s + (a.wordCount || 0), 0),
      readingMinutes: articles.reduce(
        (s, a) => s + (a.readingTimeMinutes || 0),
        0,
      ),
      reactions: articles.reduce((s, a) => s + (a.reactions || 0), 0),
      comments: articles.reduce((s, a) => s + (a.comments || 0), 0),
      githubContributions: contrib.total,
      githubActiveDays: contrib.days.filter((d) => d.count > 0).length,
      publicRepos: user.public_repos,
      reposCreated: repos2026.filter((r) => !r.fork).length,
    },
    articles,
    github: {
      login: user.login,
      name: user.name,
      bio: user.bio,
      publicRepos: user.public_repos,
      followers: user.followers,
      contributions: contrib.total,
      days: contrib.days,
      reposCreated2026: repos2026,
    },
    months,
  };

  await mkdir(join(root, "data"), { recursive: true });
  await writeFile(outPath, `${JSON.stringify(archive, null, 2)}\n`);
  console.log(
    `Wrote ${outPath}: ${archive.totals.articles} articles, ${archive.totals.words} words, ${archive.totals.githubContributions} contributions`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
