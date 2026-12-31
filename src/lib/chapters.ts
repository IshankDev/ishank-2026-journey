export type ChapterLook = {
  id: string;
  index: number;
  nickname: string;
  stamp: string;
  stampTone: string;
  sky: string;
  ground: string;
  grid: string;
  fog: string;
  road: string;
  accent: string;
};

export const CHAPTER_LOOKS: ChapterLook[] = [
  {
    id: "foundation",
    index: 1,
    nickname: "The open flats",
    stamp: "BASE",
    stampTone: "#c9841d",
    sky: "#d7c39a",
    ground: "#c4a36a",
    grid: "#b89258",
    fog: "#e4d2a8",
    road: "#c45c2a",
    accent: "#f0c93a",
  },
  {
    id: "ai",
    index: 2,
    nickname: "The signal rise",
    stamp: "SIGNAL",
    stampTone: "#2f6f62",
    sky: "#c5d4c8",
    ground: "#7f9a68",
    grid: "#6d8858",
    fog: "#d5e0c8",
    road: "#c45c2a",
    accent: "#f0c93a",
  },
  {
    id: "enterprise",
    index: 3,
    nickname: "The cut stone",
    stamp: "GATE",
    stampTone: "#8a4b2a",
    sky: "#cfc3ae",
    ground: "#8d7a5c",
    grid: "#75644c",
    fog: "#ddd0b8",
    road: "#c45c2a",
    accent: "#f0c93a",
  },
  {
    id: "leadership",
    index: 4,
    nickname: "The high ridge",
    stamp: "RIDGE",
    stampTone: "#3d4f6a",
    sky: "#c3ced8",
    ground: "#6f7d62",
    grid: "#5c6a52",
    fog: "#d5dde4",
    road: "#c45c2a",
    accent: "#f0c93a",
  },
  {
    id: "learning",
    index: 5,
    nickname: "The far pass",
    stamp: "PASS",
    stampTone: "#4d6280",
    sky: "#d5e2ea",
    ground: "#8ea0a8",
    grid: "#7b8d96",
    fog: "#e4eef2",
    road: "#c45c2a",
    accent: "#f0c93a",
  },
];

export function lookForLeg(index: number): ChapterLook {
  return CHAPTER_LOOKS[Math.min(CHAPTER_LOOKS.length, Math.max(1, index)) - 1];
}
