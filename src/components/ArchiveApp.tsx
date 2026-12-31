"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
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
import CanvasBoundary from "./CanvasBoundary";

const JourneyCanvas = dynamic(() => import("./JourneyCanvas"), { ssr: false });

gsap.registerPlugin(ScrollTrigger);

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

function TiltCard({
  href,
  children,
}: {
  href?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLAnchorElement | HTMLDivElement>(null);
  const tilt = {
    onMouseMove: (event: React.MouseEvent) => {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const node = ref.current;
      if (!node) return;
      const rect = node.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      node.style.transform = `rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 10).toFixed(2)}deg)`;
    },
    onMouseLeave: () => {
      if (ref.current) ref.current.style.transform = "";
    },
  };

  if (href) {
    return (
      <a
        ref={ref as React.RefObject<HTMLAnchorElement>}
        className="card"
        href={href}
        target="_blank"
        rel="noreferrer"
        {...tilt}
      >
        {children}
      </a>
    );
  }

  return (
    <div ref={ref as React.RefObject<HTMLDivElement>} className="card" {...tilt}>
      {children}
    </div>
  );
}

export default function ArchiveApp() {
  const [ready, setReady] = useState(false);
  const [entered, setEntered] = useState(false);
  const [audioOn, setAudioOn] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [activeLeg, setActiveLeg] = useState(1);
  const [askReady, setAskReady] = useState(false);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);
  const [webgl, setWebgl] = useState(false);
  const audioRef = useRef<{ stop: () => void } | null>(null);
  const odoRef = useRef<HTMLElement>(null);
  const takeawayRef = useRef<HTMLElement>(null);
  const [odoOn, setOdoOn] = useState(false);

  const articlesCount = useCountUp(archive.totals.articles, true);
  const wordsCount = useCountUp(archive.totals.words, true, 2000);
  const contribCount = useCountUp(archive.totals.githubContributions, true, 1800);
  const odoArticles = useCountUp(archive.totals.articles, odoOn);
  const odoWords = useCountUp(archive.totals.words, odoOn, 1800);
  const odoContrib = useCountUp(archive.totals.githubContributions, odoOn, 1800);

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
    motion.addEventListener("change", apply);
    window.addEventListener("resize", apply);
    const timer = window.setTimeout(() => setReady(true), motion.matches ? 200 : 2800);
    fetch("/api/ask/status")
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
    if (!entered || reduced) return;
    const lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    const raf = (time: number) => {
      lenis.raf(time);
      requestAnimationFrame(raf);
    };
    requestAnimationFrame(raf);
    lenis.on("scroll", ScrollTrigger.update);
    gsap.ticker.lagSmoothing(0);

    const trigger = ScrollTrigger.create({
      trigger: "#journey",
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        journeyState.progress = self.progress;
        const leg = Math.min(5, Math.max(1, Math.ceil(self.progress * 5) || 1));
        setActiveLeg(leg);
        const bar = document.querySelector<HTMLElement>(".progress");
        if (bar) bar.style.width = `${self.progress * 100}%`;
      },
    });

    gsap.utils.toArray<HTMLElement>(".chapter h2, .takeaway").forEach((node) => {
      gsap.fromTo(
        node,
        { y: 36, opacity: 0.12 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          scrollTrigger: { trigger: node, start: "top 85%" },
        },
      );
    });

    return () => {
      trigger.kill();
      ScrollTrigger.getAll().forEach((item) => item.kill());
      lenis.destroy();
    };
  }, [entered, reduced]);

  useEffect(() => {
    if (!odoRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setOdoOn(true);
      },
      { threshold: 0.35 },
    );
    observer.observe(odoRef.current);
    return () => observer.disconnect();
  }, [entered]);

  function enter(withAudio: boolean) {
    setEntered(true);
    if (withAudio) toggleAudio(true);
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
      const res = await fetch("/api/ask", {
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

  const maxMonthArticles = Math.max(...archive.months.map((month) => month.articles.length), 1);

  return (
    <>
      <a className="skip" href="#journey">
        Skip to the journey
      </a>
      {!reduced && ready && webgl ? (
        <CanvasBoundary>
          <JourneyCanvas mobile={mobile} />
        </CanvasBoundary>
      ) : (
        <div className="terrain-fallback" aria-hidden="true" />
      )}
      <div className="grain" />
      <div className="progress" />

      {!ready ? (
        <div className="loader" role="status" aria-live="polite">
          <div>
            <p className="loader-kicker">Plotting the 2026 archive</p>
            <svg className="loader-map" viewBox="0 0 900 280" aria-hidden="true">
              <path
                d="M40 210 C 140 200, 180 120, 270 140 S 400 230, 490 170 S 640 60, 740 90 S 840 150, 870 70"
                fill="none"
                stroke="#cbb98a"
                strokeWidth="10"
              />
              <path
                d="M40 210 C 140 200, 180 120, 270 140 S 400 230, 490 170 S 640 60, 740 90 S 840 150, 870 70"
                fill="none"
                stroke="#b5522a"
                strokeWidth="4"
                strokeDasharray="1400"
                strokeDashoffset="0"
              >
                {!reduced ? (
                  <animate
                    attributeName="stroke-dashoffset"
                    from="1400"
                    to="0"
                    dur="2.1s"
                    fill="freeze"
                  />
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
        </div>
      ) : null}

      {ready && !entered ? (
        <section className="hero">
          <p className="hero-kicker">{professionalJourney.opening.kicker}</p>
          <h1>
            {professionalJourney.opening.title}
            <em>{professionalJourney.opening.subtitle}</em>
          </h1>
          <p className="hero-lead">{professionalJourney.opening.lead}</p>
          <div className="hero-actions">
            <button className="btn" type="button" onClick={() => enter(true)}>
              Enter with audio
            </button>
            <button className="btn ghost" type="button" onClick={() => enter(false)}>
              Enter without audio
            </button>
          </div>
        </section>
      ) : null}

      {entered ? (
        <div className="shell">
          <header className="topbar">
            <strong>Ishank&apos;s 2026</strong>
            <nav>
              <a href="#journey">Legs</a>
              <a href="#months">Months</a>
              <Link href="/topics">Topics</Link>
              <a href="#ask">Ask</a>
            </nav>
          </header>
          <nav className="month-rail" aria-label="Journey legs">
            {professionalJourney.legs.map((leg) => (
              <a
                key={leg.id}
                href={`#leg-${leg.id}`}
                className={activeLeg === leg.index ? "active" : ""}
              >
                {leg.name}
              </a>
            ))}
          </nav>

          <main id="journey">
            {professionalJourney.legs.map((leg) => {
              const articles = articlesForLeg(leg.id);
              const repos = reposForLeg(leg.id);
              return (
                <section className="chapter" id={`leg-${leg.id}`} key={leg.id}>
                  <div className="chapter-panel">
                    <p className="chapter-kicker">
                      Leg {String(leg.index).padStart(2, "0")} · {leg.name} · {leg.landmark}
                    </p>
                    <h2>{leg.headline}</h2>
                    <p className="narrator">{leg.summary}</p>
                    <p className="terrain-note">{leg.terrain}</p>
                    <div className="cards">
                      {leg.stops.map((stop) => (
                        <TiltCard key={stop.title}>
                          <p className="eyebrow">Milestone</p>
                          <h3>{stop.title}</h3>
                          <p>{stop.detail}</p>
                        </TiltCard>
                      ))}
                    </div>
                    <p className="narrator close-line">{leg.close}</p>

                    {articles.length || repos.length ? (
                      <>
                        <p className="eyebrow" style={{ marginTop: 22 }}>
                          {mappingLabel()}
                        </p>
                        <div className="cards">
                          {articles.map((article) => (
                            <TiltCard href={article.url} key={String(article.id)}>
                              <p className="eyebrow">{formatDate(article.publishedAt)}</p>
                              <h3>{article.title}</h3>
                              <p>{article.description}</p>
                              <div className="card-meta">
                                <span>{article.wordCount} words</span>
                                {article.readingTimeMinutes ? (
                                  <span>{article.readingTimeMinutes} min</span>
                                ) : null}
                                <span>{article.sources.join(" + ")}</span>
                              </div>
                            </TiltCard>
                          ))}
                          {repos.map((repo) => (
                            <TiltCard href={repo.url} key={repo.name}>
                              <p className="eyebrow">
                                Repository · {formatDate(repo.createdAt)}
                              </p>
                              <h3>{repo.name}</h3>
                              <p>{repo.description || "Public GitHub repository."}</p>
                            </TiltCard>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
                </section>
              );
            })}
          </main>

          <section className="odometer" id="months" ref={odoRef}>
            <p className="eyebrow">Dated public record</p>
            <h2>Month by month</h2>
            <p className="narrator">
              Publishing and GitHub activity, placed by the real dates. Professional
              milestones stay on the five legs because no dates were given for them.
            </p>
            <div className="odo-grid">
              <div className="odo-card">
                <strong>{formatNumber(odoArticles)}</strong>
                <span>Articles from DEV, merged with Medium by title</span>
              </div>
              <div className="odo-card">
                <strong>{formatNumber(odoWords)}</strong>
                <span>Words counted from the published article bodies</span>
              </div>
              <div className="odo-card">
                <strong>{formatNumber(odoContrib)}</strong>
                <span>Public GitHub contributions in 2026</span>
              </div>
            </div>
            <div className="month-track">
              {archive.months.map((month) => {
                const articles = articlesForMonth(month);
                const repos = reposForMonth(month);
                return (
                  <article className="month-stop" key={month.month}>
                    <p className="eyebrow">{month.name}</p>
                    <strong>{month.articles.length}</strong>
                    <span>articles</span>
                    <div
                      className="month-bar"
                      style={{
                        width: `${(month.articles.length / maxMonthArticles) * 100}%`,
                      }}
                    />
                    <p>
                      {formatNumber(month.words)} words · {month.contributions} contributions
                    </p>
                    {narratorForMonth(month.month) ? (
                      <p className="narrator">{narratorForMonth(month.month)}</p>
                    ) : null}
                    <ul>
                      {articles.map((article) => (
                        <li key={String(article.id)}>
                          <a href={article.url} target="_blank" rel="noreferrer">
                            {formatDate(article.publishedAt)} · {article.title}
                          </a>
                        </li>
                      ))}
                      {repos.map((repo) => (
                        <li key={repo.name}>
                          <a href={repo.url} target="_blank" rel="noreferrer">
                            Repo · {repo.name}
                          </a>
                        </li>
                      ))}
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
            <form className="ask" onSubmit={ask} style={{ marginTop: 18 }}>
              <p className="eyebrow">Google Gemini · grounded on this archive</p>
              <h2>Ask my 2026</h2>
              <p className="narrator">
                Questions are answered only from the year&apos;s committed data and the
                professional journey notes.
              </p>
              {askReady ? (
                <>
                  <textarea
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    maxLength={280}
                    placeholder="What did the Billing Portal work include?"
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

          <section className="odometer" id="takeaways" ref={takeawayRef}>
            <p className="eyebrow">Biggest takeaways</p>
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
            <p className="empty-note">
              <Link href="/topics">See every topic covered in 2026</Link>
            </p>
          </section>

          <section className="exit">
            <div className="exit-sign">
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
      ) : null}

      {entered ? (
        <button className="audio-fab" type="button" onClick={() => toggleAudio()}>
          {audioOn ? "Audio on" : "Audio off"}
        </button>
      ) : null}
    </>
  );
}
