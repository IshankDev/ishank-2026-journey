#!/usr/bin/env node
/**
 * Build-time Gemini pass:
 * - cluster the year's posts into themes
 * - write a short narrator line for each month
 * - map posts onto the five professional legs
 * Requires GEMINI_API_KEY. Output is committed so the site works without a key.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const yearPath = join(root, "data", "year-2026.json");
const journeyPath = join(root, "data", "professional-journey.json");
const chaptersPath = join(root, "data", "gemini-chapters.json");
const legsPath = join(root, "data", "gemini-legs.json");

const MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-2.5-flash-lite",
];

function extractJson(text) {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced ? fenced[1] : text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1) {
    throw new Error("Gemini response did not contain JSON");
  }
  return JSON.parse(raw.slice(start, end + 1));
}

async function generate(model, key, prompt) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    }),
  });
  const body = await res.json();
  if (!res.ok) {
    const message = body?.error?.message || res.statusText;
    throw new Error(`${model}: ${message}`);
  }
  const text = body?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("")
    .trim();
  if (!text) throw new Error(`${model}: empty response`);
  return text;
}

async function callGemini(key, prompt) {
  let lastError;
  for (const model of MODELS) {
    try {
      console.log(`Calling Gemini model ${model}…`);
      const text = await generate(model, key, prompt);
      return { text, model };
    } catch (error) {
      lastError = error;
      console.warn(String(error.message || error));
    }
  }
  throw lastError;
}

async function main() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) {
    console.error("GEMINI_API_KEY is not set. Skipping Gemini narration.");
    process.exit(1);
  }

  const year = JSON.parse(await readFile(yearPath, "utf8"));
  const journey = JSON.parse(await readFile(journeyPath, "utf8"));
  const catalog = year.articles.map((article) => ({
    title: article.title,
    date: article.publishedAt.slice(0, 10),
    tags: article.tags,
    words: article.wordCount,
    description: article.description,
  }));

  const monthFacts = year.months.map((month) => ({
    month: month.name,
    articles: month.articles.length,
    words: month.words,
    contributions: month.contributions,
    repos: month.repos,
  }));

  const chapterPrompt = `You are helping archive a software architect's 2026 work year.
Use ONLY the JSON facts below. Do not invent trips, talks, jobs, products, employers, clients, or personal events.
Tone: professional, specific, and calm.

Return JSON:
{
  "themes": [{"name": string, "summary": string, "arc": string, "articleTitles": string[]}],
  "months": [{"month": number, "narrator": string, "theme": string}]
}

Rules:
- 4 to 7 themes that cluster the articles by subject, such as coding agents, local LLMs, browser automation, AI tooling, or languages and platforms, but only if the articles support those names.
- Each theme arc is one sentence describing how that topic evolved across the year, in date order.
- Exactly 12 month objects, month 1 through 12.
- Each narrator line is one or two sentences, grounded in that month's articles, word counts, GitHub contributions, and repositories.
- If a month has no articles, say so plainly and mention only the GitHub facts given.
- Do not assign the professional milestones to months. Those milestones have no dates.

ARTICLES:
${JSON.stringify(catalog, null, 2)}

MONTH FACTS:
${JSON.stringify(monthFacts, null, 2)}
`;

  const chapterResult = await callGemini(key, chapterPrompt);
  const chapters = extractJson(chapterResult.text);
  await writeFile(
    chaptersPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        model: chapterResult.model,
        source: "Google Gemini API",
        themes: chapters.themes,
        months: chapters.months,
      },
      null,
      2,
    )}\n`,
  );

  const legPrompt = `Map each published article to exactly one of these five professional legs.
Use ONLY the article titles, tags, and descriptions, plus the leg names.
Do not invent work. If an article is a hands-on AI or coding-agent piece, prefer "ai" or "learning".
If it is about building an application or developer tool, prefer "foundation".
Do not map articles to "enterprise" or "leadership" unless the title or description clearly supports that.

LEGS:
${JSON.stringify(
  journey.legs.map((leg) => ({ id: leg.id, name: leg.name, summary: leg.summary })),
  null,
  2,
)}

ARTICLES:
${JSON.stringify(catalog, null, 2)}

Return JSON:
{ "mappings": [{"title": string, "legId": "foundation"|"ai"|"enterprise"|"leadership"|"learning", "reason": string}] }
Include every article title exactly once.
`;

  const legResult = await callGemini(key, legPrompt);
  const legs = extractJson(legResult.text);
  await writeFile(
    legsPath,
    `${JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        model: legResult.model,
        source: "Google Gemini API",
        mappings: legs.mappings,
      },
      null,
      2,
    )}\n`,
  );
  console.log(`Wrote ${chaptersPath} and ${legsPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
