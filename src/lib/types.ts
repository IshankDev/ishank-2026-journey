export type Article = {
  id: number | string;
  title: string;
  url: string;
  publishedAt: string;
  tags: string[];
  reactions: number | null;
  comments: number | null;
  readingTimeMinutes: number | null;
  description: string;
  canonicalUrl: string | null;
  wordCount: number;
  sources: string[];
  mediumUrl: string | null;
};

export type Repo = {
  name: string;
  url: string;
  description: string | null;
  createdAt: string;
  pushedAt: string;
  stars: number;
  language: string | null;
  fork: boolean;
};

export type MonthRecord = {
  month: number;
  name: string;
  contributions: number;
  activeDays: number;
  articles: Array<number | string>;
  repos: string[];
  words: number;
};

export type YearArchive = {
  generatedAt: string;
  year: number;
  person: {
    name: string;
    role: string;
    location: string;
    site: string;
    github: string;
    dev: string;
    medium: string;
    x: string;
  };
  totals: {
    articles: number;
    words: number;
    readingMinutes: number;
    reactions: number;
    comments: number;
    githubContributions: number;
    githubActiveDays: number;
    publicRepos: number;
    reposCreated: number;
  };
  articles: Article[];
  github: {
    login: string;
    name: string;
    bio: string;
    publicRepos: number;
    followers: number;
    contributions: number;
    days: Array<{ date: string; count: number; level: number }>;
    reposCreated2026: Repo[];
  };
  months: MonthRecord[];
};

export type GeminiArchive = {
  generatedAt: string | null;
  model: string | null;
  source: string;
  themes: Array<{
    name: string;
    summary: string;
    arc?: string;
    articleTitles: string[];
  }>;
  months: Array<{
    month: number;
    narrator: string;
    theme: string;
  }>;
};

export type GeminiLegs = {
  generatedAt: string | null;
  model: string | null;
  source: string;
  mappings: Array<{
    title: string;
    legId: string;
    reason?: string;
  }>;
};

export type JourneyStop = {
  title: string;
  detail: string;
};

export type JourneyLeg = {
  id: string;
  index: number;
  name: string;
  landmark: string;
  terrain: string;
  headline: string;
  summary: string;
  stops: JourneyStop[];
  close: string;
};

export type ProfessionalJourney = {
  source: string;
  note: string;
  opening: {
    kicker: string;
    title: string;
    subtitle: string;
    lead: string;
  };
  legs: JourneyLeg[];
  takeaways: Array<{ area: string; growth: string }>;
  accelerator: { title: string; body: string };
  reflection: string;
  closingLine: string;
};
