import year from "../../data/year-2026.json";
import gemini from "../../data/gemini-chapters.json";
import geminiLegs from "../../data/gemini-legs.json";
import journey from "../../data/professional-journey.json";
import type {
  Article,
  GeminiArchive,
  GeminiLegs,
  MonthRecord,
  ProfessionalJourney,
  Repo,
  YearArchive,
} from "./types";

export const archive = year as YearArchive;
export const geminiArchive = gemini as GeminiArchive;
export const geminiLegMap = geminiLegs as GeminiLegs;
export const professionalJourney = journey as ProfessionalJourney;

const AI_TAGS = new Set([
  "ai",
  "aiagents",
  "agents",
  "llm",
  "mcp",
  "gemini",
  "openai",
  "machinelearning",
  "generativeai",
  "devtools",
  "cursor",
]);

export function articlesForMonth(month: MonthRecord): Article[] {
  const ids = new Set(month.articles.map(String));
  return archive.articles.filter((article) => ids.has(String(article.id)));
}

export function reposForMonth(month: MonthRecord): Repo[] {
  const names = new Set(month.repos);
  return archive.github.reposCreated2026.filter((repo) => names.has(repo.name));
}

export function narratorForMonth(month: number): string | null {
  const entry = geminiArchive.months.find((item) => item.month === month);
  return entry?.narrator?.trim() || null;
}

function tagLeg(article: Article): string {
  const tags = article.tags.map((tag) => tag.toLowerCase());
  if (tags.some((tag) => AI_TAGS.has(tag))) return "ai";
  if (tags.some((tag) => ["webdev", "android", "linux", "rust"].includes(tag))) {
    return "foundation";
  }
  return "learning";
}

export function articlesForLeg(legId: string): Article[] {
  if (geminiLegMap.mappings.length) {
    const titles = new Set(
      geminiLegMap.mappings
        .filter((item) => item.legId === legId)
        .map((item) => item.title.toLowerCase()),
    );
    return archive.articles.filter((article) =>
      titles.has(article.title.toLowerCase()),
    );
  }
  return archive.articles.filter((article) => tagLeg(article) === legId);
}

export function reposForLeg(legId: string): Repo[] {
  const repos = archive.github.reposCreated2026.filter((repo) => !repo.fork);
  if (legId === "foundation") {
    return repos.filter((repo) =>
      ["chromium-migrate", "3d-print-product-catalog", "inknest-article-platform"].includes(
        repo.name,
      ),
    );
  }
  if (legId === "ai") {
    return repos.filter((repo) =>
      ["rattle-hands-on", "render-fix-my-tests-agent", "hackershelf", "weave-decision-explorer"].includes(
        repo.name,
      ),
    );
  }
  if (legId === "learning") {
    return repos.filter((repo) => repo.name === "ishank-2026-journey");
  }
  return [];
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-IN").format(value);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export function mappingLabel(): string {
  return geminiLegMap.mappings.length
    ? "Stops mapped to this leg with Google Gemini"
    : "Public writing and repositories placed on this leg by topic";
}
