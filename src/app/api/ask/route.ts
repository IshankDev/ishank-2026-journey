import {
  archive,
  geminiArchive,
  geminiLegMap,
  professionalJourney,
} from "@/lib/archive";
import { askJson, askOptions } from "@/lib/ask-cors";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const WINDOW_MS = 10 * 60 * 1000;
const MAX_HITS = 8;
const hits = new Map<string, number[]>();

function clientKey(request: Request) {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local"
  );
}

function allow(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_HITS) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

function geminiChaptersPacket() {
  const themes = geminiArchive.themes.map((theme) => ({
    name: theme.name,
    summary: theme.summary,
    arc: theme.arc,
    articleCount: theme.articleTitles.length,
    articleTitles: theme.articleTitles,
  }));
  const ranked = [...themes].sort(
    (left, right) => right.articleCount - left.articleCount,
  );
  const topCount = ranked[0]?.articleCount ?? 0;

  return {
    sourceFile: "data/gemini-chapters.json",
    generatedAt: geminiArchive.generatedAt,
    model: geminiArchive.model,
    source: geminiArchive.source,
    themeCounts: themes.map((theme) => ({
      name: theme.name,
      articleCount: theme.articleCount,
    })),
    mostWrittenThemes: ranked
      .filter((theme) => theme.articleCount === topCount && topCount > 0)
      .map((theme) => ({
        name: theme.name,
        articleCount: theme.articleCount,
      })),
    themes,
    months: geminiArchive.months,
  };
}

function groundingPacket() {
  return {
    person: archive.person,
    totals: archive.totals,
    geminiChapters: geminiChaptersPacket(),
    geminiLegs: {
      sourceFile: "data/gemini-legs.json",
      generatedAt: geminiLegMap.generatedAt,
      model: geminiLegMap.model,
      source: geminiLegMap.source,
      mappings: geminiLegMap.mappings,
    },
    months: archive.months,
    articles: archive.articles.map((article) => ({
      title: article.title,
      date: article.publishedAt.slice(0, 10),
      url: article.url,
      tags: article.tags,
      words: article.wordCount,
      reactions: article.reactions,
      comments: article.comments,
      description: article.description,
    })),
    repos: archive.github.reposCreated2026.map((repo) => ({
      name: repo.name,
      createdAt: repo.createdAt.slice(0, 10),
      description: repo.description,
      fork: repo.fork,
      url: repo.url,
    })),
    professionalJourney,
  };
}

export async function OPTIONS(request: Request) {
  return askOptions(request);
}

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    return askJson(
      request,
      {
        error: "coming_soon",
        message:
          "Ask my 2026 is coming soon. The archive itself is fully available.",
      },
      { status: 503 },
    );
  }

  if (!allow(clientKey(request))) {
    return askJson(
      request,
      { error: "rate_limited", message: "Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  let question = "";
  try {
    const body = (await request.json()) as { question?: string };
    question = String(body.question || "").trim();
  } catch {
    return askJson(request, { error: "invalid_json" }, { status: 400 });
  }

  if (question.length < 3 || question.length > 280) {
    return askJson(
      request,
      { error: "invalid_question", message: "Ask a question between 3 and 280 characters." },
      { status: 400 },
    );
  }

  let sourceText = "";
  try {
    sourceText = await readFile(
      join(process.cwd(), "data", "professional-journey-2026.md"),
      "utf8",
    );
  } catch {
    sourceText = "";
  }

  const prompt = `You answer questions about Ishank Choudhary's 2026 work archive.
Use ONLY the JSON data and the professional journey text below. If the answer is not in those sources, say you do not have that fact.
The JSON includes data/gemini-chapters.json as geminiChapters. Use geminiChapters.themeCounts, geminiChapters.mostWrittenThemes, and geminiChapters.themes for questions about writing themes, theme article counts, monthly Gemini narrator lines, and which theme was written about most.
articleCount is the number of 2026 articles Gemini placed in that theme. You may compare those counts.
geminiLegs maps article titles onto the five professional legs.
Do not invent talks, jobs, trips, metrics, employers, clients, dates, or personal events.
The professional milestones have no dates. Do not assign them to months.
Do not name any insurance client or any client portal, product, or application name.
If a question uses a restricted product name, answer from the generic enterprise notes without repeating that name.
Keep the reply concise and professional.

PROFESSIONAL JOURNEY SOURCE:
${sourceText}

DATA:
${JSON.stringify(groundingPacket())}

QUESTION:
${question}`;

  const models = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-2.5-flash-lite"];
  let lastError = "Gemini request failed";

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    });
    const payload = (await res.json()) as {
      error?: { message?: string };
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    if (!res.ok) {
      lastError = payload.error?.message || lastError;
      continue;
    }
    const answer = payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || "")
      .join("")
      .trim();
    if (answer) {
      return askJson(request, { answer, model });
    }
  }

  return askJson(
    request,
    { error: "gemini_failed", message: "The archive could not complete that question." },
    { status: 502 },
  );
}
