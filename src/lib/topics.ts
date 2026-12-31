import { archive, geminiArchive } from "./archive";
import type { Article } from "./types";

export type TopicArticle = Article & {
  theme: string | null;
};

export function datedArticles(): TopicArticle[] {
  return archive.articles
    .filter((article) => Boolean(article.publishedAt) && Boolean(article.url))
    .map((article) => ({
      ...article,
      theme: themeForTitle(article.title),
    }))
    .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt));
}

export function themeForTitle(title: string): string | null {
  const needle = title.toLowerCase();
  for (const theme of geminiArchive.themes) {
    if (theme.articleTitles?.some((item) => item.toLowerCase() === needle)) {
      return theme.name;
    }
  }
  return null;
}

export function allTags(articles: TopicArticle[]): string[] {
  return [...new Set(articles.flatMap((article) => article.tags))].sort();
}

export function monthCounts(articles: TopicArticle[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (let month = 1; month <= 12; month += 1) {
    counts[String(month)] = 0;
  }
  for (const article of articles) {
    const month = String(Number(article.publishedAt.slice(5, 7)));
    counts[month] = (counts[month] || 0) + 1;
  }
  return counts;
}
