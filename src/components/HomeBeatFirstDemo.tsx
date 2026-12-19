"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AudioLines, Hand, Music2, Play, RotateCcw, Square } from "lucide-react";
import { StudioAudio } from "../../studio/audio";
import { chart, lessons } from "../../studio/lessons";
import { groove, isMotion, sample, type Film } from "../../studio/motion";
import { COLUMNS, dancerFrame, ROUND_BEATS } from "../../studio/round";
import { advanceRound, LEVEL, summarize, tapRound } from "./beatfirst-preview/engine";
import { drawStage } from "./home-beatfirst-stage";
import styles from "./HomeBeatFirstDemo.module.css";

const track = lessons[0];
const interval = 60_000 / track.bpm;
const media = "/beatfirst-v2/";
type Result = ReturnType<typeof summarize>;
type Session = { round: ReturnType<typeof chart>; frame: number; ready: boolean; feedbackUntil: number };

async function loadStep(): Promise<Film> {
  const response = await fetch(media + "choreography.json", { signal: AbortSignal.timeout?.(15000) });
  if (!response.ok) throw new Error("Unable to load the Two-Step");
  const step = (await response.json())[track.motionKey];
  if (!isMotion(step)) throw new Error("Incomplete Two-Step");
  return step;
}

export default function HomeBeatFirstDemo({ studioEnabled }: { studioEnabled: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const pad = useRef<HTMLButtonElement>(null);
  const step = useRef<Film | null>(null);
  const session = useRef<Session | null>(null);
  const [audio] = useState(() => new StudioAudio());
  const [active, setActive] = useState(false);
  const [beat, setBeat] = useState<number | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState(false);
  const [result, setResult] = useState<Result>();
  const [best, setBest] = useState(0);
  const [canRetry, setCanRetry] = useState(false);

  const cancel = useCallback(() => {
    if (!session.current) return;
    cancelAnimationFrame(session.current.frame);
    session.current = null;
    audio.stop();
    if (canvas.current) drawStage(canvas.current);
  }, [audio]);

  const stop = useCallback(() => {
    cancel();
    setActive(false);
  }, [cancel]);

  useEffect(() => {
    if (canvas.current) drawStage(canvas.current);
    const onVisibility = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", stop);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", stop);
      cancel();
    };
  }, [cancel, stop]);

  useEffect(() => {
    if (active) {
      pad.current?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 767px)").matches) {
        stage.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
      }
    }
    if (result) {
      const timer = setTimeout(() => setCanRetry(true), 500);
      return () => clearTimeout(timer);
    }
  }, [active, result]);

  async function start() {
    if (session.current) return;
    const run: Session = { round: chart(0), frame: 0, ready: false, feedbackUntil: -Infinity };
    session.current = run;
    setResult(undefined);
    setCanRetry(false);
    setActive(true);
    setError(false);
    setBeat(null);
    setFeedback("");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    try {
      // Start audio inside the user's gesture. Hold the count-in until the
      // dancers are ready, without loading music or motion on a page visit.
      const ready = !reduced && !step.current
        ? loadStep().then(film => { step.current = film; })
        : undefined;
      await audio.start(media + "audio/" + track.id + ".mp3", track.bpm, ready);
      const film = reduced ? null : step.current;
      if (session.current !== run) return;
      run.ready = true;
      let lastBeat: number | undefined;
      let lastDraw = -Infinity;
      const update = () => {
        if (session.current !== run) return;
        if (audio.interrupted) {
          stop();
          setError(true);
          return;
        }
        const ms = audio.elapsedMs();
        run.round = advanceRound(run.round, ms);
        if (ms >= run.round.durationMs) {
          const score = summarize(run.round);
          stop();
          setBest(current => Math.max(current, score.score));
          setResult(score);
          return;
        }
        const position = ms / interval;
        const current = Math.max(-LEVEL.countInBeats, Math.floor(position));
        if (current !== lastBeat) {
          lastBeat = current;
          setBeat(current);
        }
        if (Number.isFinite(run.feedbackUntil) && ms >= run.feedbackUntil) {
          run.feedbackUntil = -Infinity;
          setFeedback("");
        }
        if (film && canvas.current && ms - lastDraw >= 30) {
          const frame = dancerFrame(run.round, ms);
          // Hold a successful step through the next beat's tap window.
          const hold = frame.pose === "groove" && run.round.notes[frame.row - 1]?.status === "hit";
          const pose = frame.pose === "accent" ? sample(film, position * COLUMNS)
            : hold ? sample(film, frame.row * COLUMNS - 1) : groove(film[0], position);
          drawStage(canvas.current, pose);
          lastDraw = ms;
        }
        run.frame = requestAnimationFrame(update);
      };
      update();
    } catch {
      if (session.current !== run) return;
      stop();
      setError(true);
    }
  }

  function tap() {
    const run = session.current;
    if (!run?.ready || audio.interrupted) return;
    const ms = audio.elapsedMs();
    const hit = tapRound(run.round, ms);
    run.round = hit.round;
    if (hit.feedback) {
      run.feedbackUntil = ms + 410;
      setFeedback(hit.feedback);
    }
  }

  const count = beat === null ? null : beat < 0 ? LEVEL.countInBeats + beat + 1 : beat % 4 + 1;
  const counting = beat !== null && beat < 0;

  return (
    <section id="rhythm-trainer" aria-labelledby="beatfirst-heading" className={styles.section}>
      <div className={styles.banner}>
        <div className={styles.intro}>
          <h2 id="beatfirst-heading" className={styles.title}>
            <span className={styles.launch}><AudioLines size={22} aria-hidden /> BeatFirst V2 is here</span>
            <span className={styles.slogan}>You tap. <strong>They dance.</strong></span>
          </h2>
          <p>Pick your dancer and tap along to 12 original tracks. See if you’re early, late or right on time.</p>
        </div>
        <div ref={stage} className={styles.stage}>
          <div className={styles.scene} style={studioEnabled ? { backgroundImage: "url(/beatfirst-v2/studio.webp)" } : undefined} />
          <div className={styles.cast} aria-hidden>
            <canvas ref={canvas} width="1280" height="840" />
            <Music2 className={styles.note} fill="currentColor" />
            <Music2 className={styles.note2} fill="currentColor" />
          </div>
          {studioEnabled && (
            <div className={styles.player}>
              {active ? <>
                <div className={styles.status}>
                  <strong>{beat === null ? "Loading…" : counting ? "Count in" : feedback || "Tap along"}</strong>
                  <span>{counting || beat === null ? "Then tap every beat" : `Beat ${beat + 1} of ${ROUND_BEATS}`}</span>
                </div>
                <button className={styles.pad} type="button" ref={pad} aria-label="Tap to the beat"
                  onPointerDown={e => { if (e.isPrimary && e.button === 0) tap(); }}
                  onKeyDown={e => {
                    if (e.key === " " || e.key === "Enter") {
                      e.preventDefault();
                      if (!e.repeat) tap();
                    }
                  }}
                  onClick={e => { if (e.detail === 0) tap(); }}>
                  <span key={beat} aria-hidden>{count ?? "…"}</span> Tap
                </button>
                <button type="button" className={styles.stop} aria-label="Stop round" onClick={stop}><Square size={17} fill="currentColor" /></button>
              </> : result ? <>
                <button type="button" className={styles.try} onClick={start} disabled={!canRetry}>
                  <RotateCcw size={16} aria-hidden /> Retry
                </button>
                <div className={styles.status} role="status">
                  <strong>{result.hits}/{result.total} beats · {result.score}/100</strong>
                  <span>Best this visit · {best}/100</span>
                </div>
              </> : <>
                {!error && <div className={styles.cover} aria-hidden />}
                <div className={styles.status} role="status">
                  <strong>{error ? "Sample unavailable" : track.title}</strong>
                  <span>{error ? "Check audio and try again" : `Level 1 sample · ${track.bpm} BPM`}</span>
                </div>
                <button className={styles.try} type="button" onClick={start}>
                  <Hand size={17} aria-hidden /> Try {ROUND_BEATS} beats
                </button>
              </>}
            </div>
          )}
        </div>
        <div className={styles.action}>
          {/* The standalone game needs a full navigation to initialize its audio and sign-in. */}
          <a className={styles.play} href="https://dancewithceech.com/beat-first">
            <Play size={19} aria-hidden fill="currentColor" /> Play BeatFirst V2
          </a>
          <p>Start as a guest. Sign in with Google to save your progress.</p>
        </div>
      </div>
    </section>
  );
}
