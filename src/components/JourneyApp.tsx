"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { CHAPTER_LOOKS, lookForLeg } from "@/lib/chapters";
import {
  archive,
  articlesForLeg,
  articlesForMonth,
  formatDate,
  formatNumber,
  geminiArchive,
  mappingLabel,
  narratorForMonth,
  professionalJourney,
  reposForLeg,
  reposForMonth,
} from "@/lib/archive";
import { startAmbient } from "@/lib/ambient";
import { journeyState } from "@/lib/journey-state";
import { askUrl, assetPath } from "@/lib/site-path";
import CanvasBoundary from "./CanvasBoundary";

const JourneyCanvas = dynamic(() => import("./JourneyCanvas"), { ssr: false });

gsap.registerPlugin(ScrollTrigger);

const STAMP_KEY = "ishank-2026-stamps";

type StoryItem = {
  id: string;
  kicker: string;
  title: string;
  detail: string;
  href?: string;
  meta?: string;
};

function useCountUp(target: number, active: boolean, duration = 1600) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - Math.pow(1 - t, 3))));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, duration, target]);
  return value;
}

function loadStamps(): string[] {
  try {
    const raw = window.localStorage.getItem(STAMP_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

export default function JourneyApp() {
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [onMap, setOnMap] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [activeLeg, setActiveLeg] = useState(1);
  const [scene, setScene] = useState<"hero" | "overview" | "chapter" | "drive" | "editorial">("hero");
  const [menuOpen, setMenuOpen] = useState(false);
  const [stampsOpen, setStampsOpen] = useState(false);
  const [stamps, setStamps] = useState<string[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [story, setStory] = useState<StoryItem | null>(null);
  const [storyIndex, setStoryIndex] = useState(0);
  const [askReady, setAskReady] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [webgl, setWebgl] = useState(false);
  const audioRef = useRef<{ stop: () => void } | null>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);

  const articlesCount = useCountUp(archive.totals.articles, true);
  const wordsCount = useCountUp(archive.totals.words, true, 2000);
  const contribCount = useCountUp(archive.totals.githubContributions, true, 1800);

  const storiesByLeg = useMemo(() => {
    return professionalJourney.legs.map((leg) => {
      const stopStories: StoryItem[] = leg.stops.map((stop) => ({
        id: `${leg.id}-${stop.title}`,
        kicker: `${leg.landmark} · milestone`,
        title: stop.title,
        detail: stop.detail,
      }));
      const articleStories: StoryItem[] = articlesForLeg(leg.id)
        .slice(0, 5)
        .map((article) => ({
          id: String(article.id),
          kicker: `${formatDate(article.publishedAt)} · writing`,
          title: article.title,
          detail: article.description,
          href: article.url,
          meta: `${article.wordCount} words`,
        }));
      return [...stopStories, ...articleStories].slice(0, 8);
    });
  }, []);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => {
      setReduced(motion.matches);
      journeyState.reducedMotion = motion.matches;
      setMobile(window.innerWidth < 800);
    };
    apply();
    try {
      const probe = document.createElement("canvas");
      setWebgl(Boolean(probe.getContext("webgl") || probe.getContext("experimental-webgl")));
    } catch {
      setWebgl(false);
    }
    setStamps(loadStamps());
    motion.addEventListener("change", apply);
    window.addEventListener("resize", apply);
    const timer = window.setTimeout(() => setReady(true), motion.matches ? 200 : 2600);
    fetch(askUrl("/api/ask/status"))
      .then((res) => res.json())
      .then((data: { available?: boolean }) => setAskReady(Boolean(data.available)))
      .catch(() => setAskReady(false));
    return () => {
      motion.removeEventListener("change", apply);
      window.removeEventListener("resize", apply);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    journeyState.leg = activeLeg;
    journeyState.scene = onMap ? "overview" : scene;
    document.body.dataset.scene = onMap ? "overview" : scene;
    document.body.dataset.map = onMap ? "1" : "0";
    document.body.dataset.entered = entered ? "1" : "0";
  }, [activeLeg, scene, onMap, entered]);

  useEffect(() => {
    if (!entered || reduced || onMap) return;
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    let frame = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: "#journey",
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          journeyState.progress = self.progress;
          const bar = document.querySelector<HTMLElement>(".progress");
          if (bar) bar.style.transform = `scaleX(${self.progress})`;
        },
      });

      professionalJourney.legs.forEach((leg) => {
        ScrollTrigger.create({
          trigger: `#leg-${leg.id}`,
          start: "top 55%",
          end: "bottom 45%",
          onEnter: () => collect(leg.id, leg.name),
          onEnterBack: () => setActiveLeg(leg.index),
          onToggle: (self) => {
            if (self.isActive) setActiveLeg(leg.index);
          },
        });

        gsap.utils
          .toArray<HTMLElement>(`#leg-${leg.id} .reveal`)
          .forEach((node) => {
            gsap.fromTo(
              node,
              { y: 28, opacity: 0.08 },
              {
                y: 0,
                opacity: 1,
                duration: 0.7,
                ease: "power2.out",
                scrollTrigger: { trigger: node, start: "top 86%" },
              },
            );
          });

        ScrollTrigger.create({
          trigger: `#leg-${leg.id} .leg-hero`,
          start: "top 78%",
          end: "bottom 18%",
          onToggle: (self) => {
            if (!self.isActive) return;
            journeyState.scene = "chapter";
            setScene("chapter");
            setActiveLeg(leg.index);
          },
        });

        ScrollTrigger.create({
          trigger: `#drive-${leg.id}`,
          start: "top 70%",
          end: "bottom 20%",
          onUpdate: (self) => {
            journeyState.localProgress = self.progress;
            journeyState.scene = "drive";
            setScene("drive");
            setActiveLeg(leg.index);
          },
          onLeave: () => {
            journeyState.scene = "editorial";
            setScene("editorial");
          },
          onLeaveBack: () => {
            journeyState.scene = "editorial";
            setScene("editorial");
          },
        });
      });
    });

    return () => {
      cancelAnimationFrame(frame);
      ctx.revert();
      lenis.destroy();
    };
  }, [entered, reduced, onMap]);

  useEffect(() => {
    if (!entered || !reduced) return;
    const observers = professionalJourney.legs.map((leg) => {
      const node = document.querySelector(`#leg-${leg.id}`);
      if (!node) return null;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting) collect(leg.id, leg.name);
        },
        { threshold: 0, rootMargin: "-42% 0px -42% 0px" },
      );
      observer.observe(node);
      return observer;
    });
    return () => observers.forEach((observer) => observer?.disconnect());
  }, [entered, reduced]);

  function collect(id: string, name: string) {
    setActiveLeg(professionalJourney.legs.find((leg) => leg.id === id)?.index ?? 1);
    setStamps((current) => {
      if (current.includes(id)) return current;
      const next = [...current, id];
      window.localStorage.setItem(STAMP_KEY, JSON.stringify(next));
      setToast(`New stamp · ${name}`);
      window.setTimeout(() => setToast(null), 2800);
      return next;
    });
  }

  function enter(withAudio: boolean) {
    setEntered(true);
    if (reduced) {
      setOnMap(false);
      setScene("editorial");
      journeyState.scene = "editorial";
    } else {
      setOnMap(true);
      setScene("overview");
      journeyState.scene = "overview";
    }
    if (withAudio) toggleAudio(true);
  }

  function startScroll() {
    setOnMap(false);
    setScene("editorial");
    journeyState.scene = "editorial";
    window.setTimeout(() => {
      document.querySelector("#journey")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
    }, 40);
  }

  function jumpToLeg(id: string) {
    setMenuOpen(false);
    setOnMap(false);
    window.setTimeout(() => {
      document.querySelector(`#leg-${id}`)?.scrollIntoView({
        behavior: reduced ? "auto" : "smooth",
      });
    }, 40);
  }

  function toggleAudio(forceOn?: boolean) {
    const next = forceOn ?? !audioOn;
    if (next) {
      audioRef.current?.stop();
      audioRef.current = startAmbient();
      setAudioOn(true);
    } else {
      audioRef.current?.stop();
      audioRef.current = null;
      setAudioOn(false);
    }
  }

  async function ask(event: React.FormEvent) {
    event.preventDefault();
    setAsking(true);
    setAnswer("");
    try {
      const res = await fetch(askUrl("/api/ask"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const data = (await res.json()) as { answer?: string; message?: string };
      setAnswer(data.answer || data.message || "No answer returned.");
    } catch {
      setAnswer("The archive could not complete that question.");
    } finally {
      setAsking(false);
    }
  }

  const showCanvas = !reduced && ready && webgl && entered;
  const look = lookForLeg(activeLeg);
  const currentStories = storiesByLeg[activeLeg - 1] ?? [];
  const openStory = story ?? currentStories[storyIndex] ?? null;

  return (
    <>
      <a className="skip" href="#journey">
        Skip to the journey
      </a>

      {showCanvas ? (
        <CanvasBoundary>
          <JourneyCanvas mobile={mobile} leg={onMap ? 1 : activeLeg} overview={onMap} />

        </CanvasBoundary>
      ) : (
        <div className="terrain-fallback" aria-hidden="true" />
      )}
      <div className="grain" />
      <div className="progress" />

      {!ready ? (
        <div className="loader" role="status" aria-live="polite">
          <p className="loader-kicker">Plotting Ishank&apos;s 2026</p>
          <svg className="loader-map" viewBox="0 0 900 280" aria-hidden="true">
            <path
              d="M40 210 C 140 200, 180 120, 270 140 S 400 230, 490 170 S 640 60, 740 90 S 840 150, 870 70"
              fill="none"
              stroke="#d8c79a"
              strokeWidth="14"
            />
            <path
              d="M40 210 C 140 200, 180 120, 270 140 S 400 230, 490 170 S 640 60, 740 90 S 840 150, 870 70"
              fill="none"
              stroke="#c45c2a"
              strokeWidth="5"
              strokeDasharray="1400"
              strokeDashoffset="0"
            >
              {!reduced ? (
                <animate attributeName="stroke-dashoffset" from="1400" to="0" dur="2.1s" fill="freeze" />
              ) : null}
            </path>
          </svg>
          <div className="loader-count">
            <div>
              <strong>{formatNumber(articlesCount)}</strong>
              <span>Articles published</span>
            </div>
            <div>
              <strong>{formatNumber(wordsCount)}</strong>
              <span>Words written</span>
            </div>
            <div>
              <strong>{formatNumber(contribCount)}</strong>
              <span>GitHub contributions</span>
            </div>
          </div>
        </div>
      ) : null}

      {ready && !entered ? (
        <section className="hero">
          <div className="hero-sky" />
          <div className="hero-road" />
          <p className="hero-years">
            <span>2014</span>
            <span>2026</span>
          </p>
          <Image
            className="hero-portrait"
            src={assetPath("/portrait.png")}
            alt="Ishank Choudhary"
            width={168}
            height={168}
            priority
          />
          <p className="hero-kicker">{professionalJourney.opening.kicker}</p>
          <h1>
            Ishank&apos;s
            <em>2026</em>
          </h1>
          <p className="hero-script">Five legs, one year</p>
          <p className="hero-lead">{professionalJourney.opening.lead}</p>
          <div className="hero-actions">
            <button className="btn" type="button" onClick={() => enter(true)}>
              Start the journey
            </button>
            <button className="btn ghost" type="button" onClick={() => enter(false)}>
              Enter without audio
            </button>
          </div>
        </section>
      ) : null}

      {entered ? (
        <>
          <header className="topbar">
            <button className="brand" type="button" onClick={() => setOnMap(true)}>
              Ishank&apos;s 2026
            </button>
            <nav>
              <button type="button" onClick={() => setMenuOpen(true)}>
                Legs
              </button>
              <Link href="/topics">Topics</Link>
              <button type="button" onClick={() => setOnMap(true)}>
                3D map
              </button>
              <button type="button" onClick={() => setStampsOpen(true)}>
                <span className="stamps-full">Collect all stamps</span>
                <span className="stamps-short">Stamps</span>
                <strong>
                  {stamps.length}/{professionalJourney.legs.length}
                </strong>
              </button>
            </nav>
          </header>

          {onMap ? (
            <section
              className="overview"
              onPointerDown={(event) => {
                dragRef.current = { x: event.clientX, y: event.clientY };
              }}
              onPointerMove={(event) => {
                if (!dragRef.current) return;
                const dx = event.clientX - dragRef.current.x;
                journeyState.overviewYaw += dx * 0.005;
                journeyState.pointerX = (event.clientX / window.innerWidth - 0.5) * 2;
                journeyState.pointerY = (event.clientY / window.innerHeight - 0.5) * 2;
                dragRef.current = { x: event.clientX, y: event.clientY };
              }}
              onPointerUp={() => {
                dragRef.current = null;
              }}
            >
              <div className="overview-copy">
                <p className="eyebrow">Travel the year</p>
                <h2>Drag the map and choose a leg</h2>
                <p>
                  Five professional chapters run from the open flats to the far pass.
                  Scroll to drive, or jump straight into a chapter.
                </p>
              </div>
              <div className="overview-legs">
                {professionalJourney.legs.map((leg) => (
                  <button key={leg.id} type="button" onClick={() => jumpToLeg(leg.id)}>
                    <span>0{leg.index}</span>
                    {leg.name}
                  </button>
                ))}
              </div>
              <button className="btn overview-start" type="button" onClick={startScroll}>
                Scroll the year
              </button>
            </section>
          ) : (
            <div className="shell">
              <div className="chapter-bar">
                <p>
                  Exploring
                  <strong>{professionalJourney.legs[activeLeg - 1]?.name}</strong>
                </p>
                <div className="chapter-bar-track" aria-hidden="true">
                  <span style={{ width: `${(activeLeg / 5) * 100}%`, background: look.accent }} />
                </div>
                <a className="btn" href="#ask">
                  Ask 2026
                </a>
              </div>

              <main id="journey">
                {professionalJourney.legs.map((leg, index) => {
                  const stories = storiesByLeg[index];
                  const articles = articlesForLeg(leg.id);
                  const repos = reposForLeg(leg.id);
                  const prev = professionalJourney.legs[index - 1];
                  const next = professionalJourney.legs[index + 1];
                  return (
                    <section className="leg" id={`leg-${leg.id}`} key={leg.id}>
                      <div className="leg-hero">
                        <p className="hero-years">
                          <span>0{leg.index}</span>
                          <span>{lookForLeg(leg.index).stamp}</span>
                        </p>
                        {prev ? (
                          <a className="leg-skip prev" href={`#leg-${prev.id}`}>
                            Prev. leg
                          </a>
                        ) : (
                          <button className="leg-skip prev" type="button" onClick={() => setOnMap(true)}>
                            3D map
                          </button>
                        )}
                        {next ? (
                          <a className="leg-skip next" href={`#leg-${next.id}`}>
                            Next. leg
                          </a>
                        ) : (
                          <a className="leg-skip next" href="#months">
                            Months
                          </a>
                        )}
                        <p className="script">{CHAPTER_LOOKS[index].nickname}</p>
                        <h2>{leg.name}</h2>
                        <p className="scroll-hint">Scroll to explore</p>
                      </div>

                      <div className="leg-welcome">
                        <p className="eyebrow reveal">Welcome to {leg.name}</p>
                        <h3 className="reveal">{leg.headline}</h3>
                        <p className="narrator reveal">{leg.summary}</p>
                        <div className="collage">
                          <figure className="collage-portrait">
                            <Image src={assetPath("/portrait.png")} alt="Ishank Choudhary" width={280} height={280} />
                            <figcaption>{CHAPTER_LOOKS[index].nickname}</figcaption>
                          </figure>
                          {leg.stops.slice(0, 6).map((stop, stopIndex) => (
                            <button
                              key={stop.title}
                              type="button"
                              className={`collage-card tilt-${stopIndex % 3}`}
                              onClick={() => {
                                setStoryIndex(stopIndex);
                                setStory({
                                  id: `${leg.id}-${stop.title}`,
                                  kicker: leg.landmark,
                                  title: stop.title,
                                  detail: stop.detail,
                                });
                                setActiveLeg(leg.index);
                              }}
                            >
                              <span>0{stopIndex + 1}</span>
                              {stop.title}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="leg-about">
                        <ol className="stop-rail">
                          {leg.stops.map((stop) => (
                            <li key={stop.title}>{stop.title}</li>
                          ))}
                        </ol>
                        <div className="about-copy">
                          <Image
                            className="about-portrait"
                            src={assetPath("/portrait.png")}
                            alt=""
                            width={88}
                            height={88}
                          />
                          <p className="script">About</p>
                          <h3 className="reveal">{leg.landmark}</h3>
                          <p className="narrator">{leg.summary}</p>
                          <p className="terrain-note">{leg.terrain}</p>
                          <p className="narrator close-line">{leg.close}</p>
                        </div>
                      </div>

                      <div className="leg-stories">
                        <p className="script">Must-see on this leg</p>
                        <h3>Roadside stories</h3>
                        <p className="narrator">
                          Milestones from the year, plus public writing mapped onto this chapter.
                        </p>
                        <div className="story-stage">
                          {stories[0] ? (
                            <article className="story-hero">
                              <p className="eyebrow">Story {String(1).padStart(2, "0")}</p>
                              <h4>{stories[0].title}</h4>
                              <p>{stories[0].detail}</p>
                              <button
                                className="btn"
                                type="button"
                                onClick={() => {
                                  setActiveLeg(leg.index);
                                  setStoryIndex(0);
                                  setStory(stories[0]);
                                }}
                              >
                                Read the story
                              </button>
                            </article>
                          ) : null}
                          <div className="story-row">
                            {stories.slice(1, 5).map((item, storyNo) => (
                              <button
                                key={item.id}
                                type="button"
                                className="story-card"
                                onClick={() => {
                                  setActiveLeg(leg.index);
                                  setStoryIndex(storyNo + 1);
                                  setStory(item);
                                }}
                              >
                                <p className="eyebrow">{item.kicker}</p>
                                <strong>{item.title}</strong>
                              </button>
                            ))}
                          </div>
                        </div>
                        {articles.length || repos.length ? (
                          <p className="empty-note">{mappingLabel()}</p>
                        ) : null}
                      </div>

                      <div className="leg-drive" id={`drive-${leg.id}`}>
                        <div className="drive-copy">
                          <p className="eyebrow">Explore in 3D</p>
                          <h3>{leg.landmark}</h3>
                          <p>
                            Scroll and the van follows the road past this chapter&apos;s stops.
                          </p>
                        </div>
                      </div>
                    </section>
                  );
                })}
              </main>

              <section className="months" id="months">
                <p className="script">Detours</p>
                <h2>Month by month</h2>
                <p className="narrator">
                  Publishing and GitHub activity, placed by the real dates. Professional
                  milestones stay on the five legs because no dates were given for them.
                </p>
                <div className="odo-grid">
                  <div className="odo-card">
                    <strong>{formatNumber(archive.totals.articles)}</strong>
                    <span>Articles from DEV, merged with Medium by title</span>
                  </div>
                  <div className="odo-card">
                    <strong>{formatNumber(archive.totals.words)}</strong>
                    <span>Words counted from the published article bodies</span>
                  </div>
                  <div className="odo-card">
                    <strong>{formatNumber(archive.totals.githubContributions)}</strong>
                    <span>Public GitHub contributions in 2026</span>
                  </div>
                </div>
                <div className="month-track">
                  {archive.months.map((month) => {
                    const monthArticles = articlesForMonth(month);
                    const monthRepos = reposForMonth(month);
                    return (
                      <article className="month-stop" key={month.month}>
                        <p className="eyebrow">{month.name}</p>
                        <strong>{month.articles.length}</strong>
                        <span>articles</span>
                        <p>
                          {formatNumber(month.words)} words · {month.contributions} contributions
                        </p>
                        {narratorForMonth(month.month) ? (
                          <p className="narrator">{narratorForMonth(month.month)}</p>
                        ) : null}
                        <ul>
                          {monthArticles.map((article) => (
                            <li key={String(article.id)}>
                              <a href={article.url} target="_blank" rel="noreferrer">
                                {formatDate(article.publishedAt)} · {article.title}
                              </a>
                            </li>
                          ))}
                          {monthRepos.map((repo) => (
                            <li key={repo.name}>
                              <a href={repo.url} target="_blank" rel="noreferrer">
                                Repo · {repo.name}
                              </a>
                            </li>
                          ))}
                          {!monthArticles.length && !monthRepos.length ? (
                            <li className="empty-note">
                              No public articles or new repositories this month.
                            </li>
                          ) : null}
                        </ul>
                      </article>
                    );
                  })}
                </div>
                <p className="empty-note">
                  <Link href="/topics">Every topic I covered in 2026</Link>
                </p>
              </section>

              <section className="ask-wrap" id="ask">
                <div className="ask">
                  <p className="eyebrow">Reflection</p>
                  <h2>{professionalJourney.accelerator.title}</h2>
                  <p className="narrator">{professionalJourney.accelerator.body}</p>
                </div>
                <form className="ask" onSubmit={ask}>
                  <p className="eyebrow">Google Gemini · grounded on this archive</p>
                  <h2>Ask my 2026</h2>
                  <p className="narrator">
                    Questions are answered only from the year&apos;s committed data, the
                    Gemini theme clusters, and the professional journey notes.
                  </p>
                  {askReady ? (
                    <>
                      <textarea
                        value={question}
                        onChange={(event) => setQuestion(event.target.value)}
                        maxLength={280}
                        placeholder="What did the enterprise UI work include?"
                        aria-label="Ask a question about the 2026 archive"
                      />
                      <button className="btn" type="submit" disabled={asking}>
                        {asking ? "Asking…" : "Ask Gemini"}
                      </button>
                    </>
                  ) : (
                    <p className="empty-note">
                      Ask my 2026 is coming soon. The rest of the archive is open.
                    </p>
                  )}
                  {answer ? <p className="ask-answer">{answer}</p> : null}
                </form>
              </section>

              <section className="takeaways" id="takeaways">
                <p className="script">Biggest takeaways</p>
                <h2>Area by growth</h2>
                <div className="takeaway-grid">
                  {professionalJourney.takeaways.map((item) => (
                    <article className="takeaway" key={item.area}>
                      <p className="eyebrow">{item.area}</p>
                      <h3>{item.growth}</h3>
                    </article>
                  ))}
                </div>
                {geminiArchive.themes.length ? (
                  <div className="themes">
                    <p className="eyebrow">Themes clustered with Google Gemini</p>
                    {geminiArchive.themes.map((theme) => (
                      <article className="theme" key={theme.name}>
                        <h3>{theme.name}</h3>
                        <p>{theme.summary}</p>
                      </article>
                    ))}
                  </div>
                ) : null}
                <p className="narrator close-line">{professionalJourney.reflection}</p>
                <p className="closing-quote">{professionalJourney.closingLine}</p>
              </section>

              <section className="exit">
                <div className="exit-sign">
                  <Image
                    className="exit-portrait"
                    src={assetPath("/portrait.png")}
                    alt="Ishank Choudhary"
                    width={96}
                    height={96}
                  />
                  <p className="eyebrow">Next exit</p>
                  <h2>2027</h2>
                  <p>The public record continues from here.</p>
                  <div className="footer-links">
                    <Link href="/topics">Topics</Link>
                    <a href={archive.person.site}>ishankdev.in</a>
                    <a href={archive.person.dev}>DEV</a>
                    <a href={archive.person.github}>GitHub</a>
                    <a href={archive.person.medium}>Medium</a>
                  </div>
                </div>
              </section>
            </div>
          )}
        </>
      ) : null}

      {entered ? (
        <button className="audio-fab" type="button" onClick={() => toggleAudio()}>
          {audioOn ? "Audio on" : "Audio off"}
        </button>
      ) : null}

      {toast ? <div className="toast">{toast}</div> : null}

      {menuOpen ? (
        <div className="overlay" role="dialog" aria-label="Journey legs">
          <button className="overlay-close" type="button" onClick={() => setMenuOpen(false)}>
            Close
          </button>
          <p className="script">Choose a chapter</p>
          <div className="overlay-legs">
            {professionalJourney.legs.map((leg) => (
              <button key={leg.id} type="button" onClick={() => jumpToLeg(leg.id)}>
                {leg.name}
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {stampsOpen ? (
        <div className="overlay stamps-overlay" role="dialog" aria-label="Stamp collection">
          <button className="overlay-close" type="button" onClick={() => setStampsOpen(false)}>
            Close
          </button>
          <p className="script">Collect the legs</p>
          <h2>
            Unlock the year
            <span>
              {stamps.length}/{professionalJourney.legs.length}
            </span>
          </h2>
          <div className="stamp-grid">
            {professionalJourney.legs.map((leg) => {
              const collected = stamps.includes(leg.id);
              const stamp = lookForLeg(leg.index);
              return (
                <article key={leg.id} className={collected ? "stamp on" : "stamp"}>
                  <b style={{ background: stamp.stampTone }}>{stamp.stamp}</b>
                  <p>{leg.name}</p>
                  <span>{collected ? "Collected" : "Scroll this leg"}</span>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {story && openStory ? (
        <div className="overlay story-overlay" role="dialog" aria-label={openStory.title}>
          <button className="overlay-close" type="button" onClick={() => setStory(null)}>
            Close
          </button>
          <p className="eyebrow">{openStory.kicker}</p>
          <h2>{openStory.title}</h2>
          <p className="narrator">{openStory.detail}</p>
          {openStory.meta ? <p className="empty-note">{openStory.meta}</p> : null}
          <div className="story-nav">
            <button
              type="button"
              onClick={() => {
                const next = (storyIndex - 1 + currentStories.length) % currentStories.length;
                setStoryIndex(next);
                setStory(currentStories[next] ?? null);
              }}
            >
              Prev. story
            </button>
            <button
              type="button"
              onClick={() => {
                const next = (storyIndex + 1) % currentStories.length;
                setStoryIndex(next);
                setStory(currentStories[next] ?? null);
              }}
            >
              Next story
            </button>
          </div>
          {openStory.href ? (
            <a className="btn" href={openStory.href} target="_blank" rel="noreferrer">
              Open the article
            </a>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
