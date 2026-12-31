# Ishank's 2026

A scroll-driven journey through Ishank Choudhary's 2026 work year. After a topographic loader and a desert-road hero, the visitor opens a 3D overview map, then travels five professional legs: technical foundation, AI innovation, enterprise delivery and solution architecture, leadership, and continuous learning. Each leg has a chapter hero, a welcome collage, an about panel, roadside stories, and a miniature 3D drive. Visiting a leg collects a stamp. A separate month-by-month layer shows the dated public record of articles and GitHub activity. The illustrated portrait in `public/portrait.png` is used on the hero, chapter collages, about panels, and the 2027 exit.

`/topics` collects every 2026 article from DEV and Medium in one place. The default view is a January–December list of article titles, with a timeline and Gemini topic clusters beside it. Dated articles in the archive start in September.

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

2. **Topics page.** `/topics` lists every dated article by month from January to December, and uses the committed Gemini themes, including each theme's one-line arc summary.

3. **Live questions.** `POST /api/ask` sends the visitor's question to Gemini with the year's JSON, `data/gemini-chapters.json`, `data/gemini-legs.json`, and the professional journey text as the grounding context. Theme questions can use the committed per-theme article counts. The route reads `GEMINI_API_KEY` from the environment. If the key is unset, the box shows a coming-soon state and the rest of the site still works.

4. **Journey stills.** `npm run data:art` asks a Gemini image model to restage the portrait into chapter scenes and writes them to `public/journey/`. That pass needs image-generation quota on the same key. The site still uses the original portrait if those stills are missing.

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

The live archive is published at [https://ishankdev.in/2026/](https://ishankdev.in/2026/). GitHub Pages serves the static export from that path. Ask my 2026 stays on a Netlify function so the Gemini key never ships to the browser:

```bash
# After the Netlify site is linked and GEMINI_API_KEY is set:
NEXT_PUBLIC_ASK_ORIGIN=https://YOUR-SITE.netlify.app npm run build:pages
```

Copy `out/` to the Pages repo as `/2026`.

## Motion and audio

Desktop and mobile both use the scroll journey. `prefers-reduced-motion` skips the 3D canvas, Lenis smoothing, and kinetic transitions, and shows the same chapters as a static archive. Ambient audio is optional, synthesized in the browser, and off until the visitor opts in. Collected stamps are stored in the browser.
