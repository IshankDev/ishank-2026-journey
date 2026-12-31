# Ishank's 2026

A scroll-driven archive of Ishank Choudhary's 2026 work year. The main journey follows five professional legs: technical foundation, AI innovation, enterprise delivery and solution architecture, leadership, and continuous learning. A separate month-by-month layer shows the dated public record of articles and GitHub activity. The road from desert terrain toward the mountains is a visual metaphor for that year of work.

`/topics` collects every 2026 article from DEV and Medium in one place, with a timeline view and Gemini topic clusters.

## Stack

- Next.js App Router and React
- Three.js with React Three Fiber for the terrain, road, landmarks, and camera
- GSAP ScrollTrigger and Lenis for scroll-linked motion
- Google Gemini for theme clustering, monthly narrator lines, mapping posts to legs, and the live "Ask my 2026" box

## Data pipeline

Refresh the archive from public sources:

```bash
npm run data:fetch
```

`scripts/fetch-data.mjs` writes `data/year-2026.json` from:

- DEV: `https://dev.to/api/articles?username=ishank-dev&per_page=100`, plus each article body for word counts
- Medium RSS: `https://medium.com/feed/@ishank.iandroid`, merged onto DEV posts by normalized title
- GitHub: public profile, repositories, and 2026 contribution counts for `IshankDev`

The professional story lives in `data/professional-journey-2026.md` and the structured legs in `data/professional-journey.json`. Those milestones have no dates, so they are shown by leg, not on the calendar. `data/milestones.json` stays empty for any later dated entries.

## Google Gemini

Gemini is used in three places.

1. **Build time.** `scripts/gemini-narrate.mjs` reads the committed year JSON, asks Gemini to cluster the year's posts into themes, write a short narrator line for each month, and map posts onto the five legs. Results are stored in `data/gemini-chapters.json` and `data/gemini-legs.json`.

```bash
GEMINI_API_KEY=your_key npm run data:gemini
```

The site reads those committed files, so a key is not required to browse the archive.

2. **Topics page.** `/topics` uses the committed Gemini themes, including each theme's one-line arc summary.

3. **Live questions.** `POST /api/ask` sends the visitor's question to Gemini with the year's JSON and the professional journey text as the only grounding context. The route reads `GEMINI_API_KEY` from the environment. If the key is unset, the box shows a coming-soon state and the rest of the site still works.

Get a key from [Google AI Studio](https://aistudio.google.com/apikey).

## Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and [http://localhost:3000/topics](http://localhost:3000/topics).

Production:

```bash
npm run build
npm start
```

## Motion and audio

Desktop and mobile both use the scroll journey. `prefers-reduced-motion` skips the 3D canvas, Lenis smoothing, and kinetic transitions, and shows the same chapters as a static archive. Ambient audio is optional, synthesized in the browser, and off until the visitor opts in.
