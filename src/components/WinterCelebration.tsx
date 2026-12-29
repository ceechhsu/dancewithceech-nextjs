"use client";

import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { ticketDay, drawDay, type GiveawayMode } from "@/lib/golden-ticket-window";
import GoldenTicket from "./GoldenTicket";
import { winterSchedule, type WinterPhase } from "@/lib/winter-season";
import { useWinterToy } from "./useWinterToy";
import styles from "./WinterCelebration.module.css";

const greetings = {
  advent: "Happy holidays!",
  eve: "Happy Christmas Eve!",
  christmas: "Merry Christmas!",
  countdown: "Here comes 2027!",
  party: "Happy New Year’s Eve!",
  "new-year": "Happy New Year!",
};
const moves = [
  ["The two-step", "Step right, tap your left foot in. Now go left. Keep it going for eight counts."],
  ["The freeze", "Dance for seven counts. Freeze on eight. See if a friend can copy your pose."],
  ["The shoulder groove", "Bounce on the beat. Add a shoulder roll on counts two and four."],
  ["The switch", "Pick a move for four counts. Let a friend lead the next four. Now switch again."],
];
const preference = "dwc-winter-2026-hidden";
const change = "dwc-winter-change";
let hidden = false;
function snapshot() {
  const { phase } = winterSchedule(new Date());
  return phase && hidden ? "hidden" : phase;
}
function serverSnapshot() { return null; }
function subscribe(notify: () => void) {
  try { hidden = sessionStorage.getItem(preference) === "yes"; } catch { /* memory only */ }
  let timer: ReturnType<typeof setTimeout> | undefined;
  function refresh() {
    clearTimeout(timer);
    notify();
    const { delay } = winterSchedule(new Date());
    if (delay !== null || ticketDay() <= drawDay) timer = setTimeout(refresh, delay ?? 3600000);
  }
  refresh();
  window.addEventListener(change, refresh);
  window.addEventListener("pageshow", refresh);
  window.addEventListener("focus", refresh);
  document.addEventListener("visibilitychange", refresh);
  return () => {
    clearTimeout(timer);
    window.removeEventListener(change, refresh);
    window.removeEventListener("pageshow", refresh);
    window.removeEventListener("focus", refresh);
    document.removeEventListener("visibilitychange", refresh);
  };
}
function toggle() {
  hidden = !hidden;
  try { sessionStorage.setItem(preference, hidden ? "yes" : "no"); } catch { /* memory only */ }
  window.dispatchEvent(new Event(change));
}
function christmas(phase: WinterPhase) {
  return phase === "advent" || phase === "eve" || phase === "christmas";
}

export function WinterLogo() {
  const phase = useSyncExternalStore(subscribe, snapshot, serverSnapshot);
  if (!phase || phase === "hidden") return null;
  return <span aria-hidden="true" className={christmas(phase) ? styles.hat : styles.stars} />;
}

function Confetti() {
  return <span className={styles.confetti} aria-hidden="true">
    {Array.from({ length: 38 }, (_, i) => (
      <i key={i} style={{ left: (i * 37 % 100) + "%", animationDelay: (i * 109 % 700) + "ms",
        "--drift": ((i * 17 % 80) - 40) + "px" } as CSSProperties} />
    ))}
  </span>;
}

function Party({ phase, hero, challenges, giveaway }: { phase: WinterPhase; hero: boolean; challenges: boolean; giveaway: GiveawayMode }) {
  const xmas = christmas(phase);
  const dialog = useRef<HTMLDialogElement>(null);
  const sound = useRef<HTMLAudioElement | null>(null);
  const giftSound = useRef<HTMLAudioElement | null>(null);
  const present = useRef<HTMLSpanElement>(null);
  const character = useWinterToy(xmas ? "mittens" : "gold-dj");
  const gift = useWinterToy(xmas ? "ribbon" : "midnight");
  const heading = useId();
  const [plays, setPlays] = useState(0);
  const [move, setMove] = useState(0);
  const [openings, setOpenings] = useState(0);
  const special = phase !== "advent" && phase !== "countdown";

  useEffect(() => () => {
    sound.current?.pause();
    giftSound.current?.pause();
  }, []);
  useEffect(() => {
    if (!plays) return;
    const timer = setTimeout(() => setPlays(0), xmas ? 2450 : 4630);
    return () => clearTimeout(timer);
  }, [plays, xmas]);

  function play() {
    setPlays(n => n + 1);
    const audio = sound.current ??= new Audio(xmas ? "/winter/classic-santa.mp3" : "/winter/neon-kick.mp3");
    audio.currentTime = 0;
    void audio.play().catch(() => { /* the visual greeting works without sound */ });
    character.animate(audio);
  }
  function unwrap() {
    if (!giveaway) setMove(n => openings ? (n + 1) % moves.length : Math.floor(Math.random() * moves.length));
    setOpenings(n => n + 1);
    if (!giveaway && !dialog.current?.open) dialog.current?.showModal();
    sound.current?.pause();
    setPlays(0);
    character.reset();
    const audio = giftSound.current ??= new Audio(
      xmas ? "/winter/ribbon-sparkle.mp3" : "/winter/cork-and-confetti.mp3"
    );
    audio.currentTime = 0;
    void audio.play().catch(() => { /* the move and animation still work */ });
    if (giveaway) gift.animate(audio);
    else gift.animate(audio, present);
  }

  return <div className={styles.scene} data-season={phase} data-theme={xmas ? "christmas" : "gold"}>
    <span aria-hidden="true" className={styles.lights} />
    {hero && special && <Confetti />}
    <div className={styles.row}>
      <button type="button" className={styles.sound} {...character.controls} onClick={play}
        aria-label={greetings[phase] + (xmas ? " Play the snowman’s Ho ho ho!" : " Play Gold DJ’s Neon Kick beat")}>
        <span ref={character.art} className={styles.character} data-dance={!!plays} aria-hidden="true" />
        <span className={styles.words}>
          <strong>{greetings[phase]}</strong>
          <span aria-live="polite">
            <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true" fill="currentColor"><path d="M2 7h4l5-4v14l-5-4H2z"/><path d="M14 7q3 3 0 6m2-9q6 6 0 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
            {plays ? (xmas ? "Ho ho ho!" : "1, 2, 3, 4!") : (xmas ? "Tap for a laugh" : "Tap for a beat")}
          </span>
        </span>
      </button>
      <button type="button" className={styles.gift} {...gift.controls} onClick={unwrap} aria-haspopup="dialog">
        <span ref={gift.art} aria-hidden="true" />
        <svg aria-hidden="true" width="13" height="13" viewBox="0 0 20 20" fill="currentColor"><path d="M2 7h4l5-4v14l-5-4H2z"/><path d="M14 7q3 3 0 6m2-9q6 6 0 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
        {giveaway ? "Win a lesson" : xmas ? "Open me" : "Surprise!"}
      </button>
    </div>
    {giveaway ? (openings > 0 && <GoldenTicket preview={giveaway === "preview"} key={openings} onDismiss={() => {
      giftSound.current?.pause();
      gift.reset();
      setOpenings(0);
    }} />) : <dialog className={styles.dialog} ref={dialog} aria-labelledby={heading} onClose={() => {
      giftSound.current?.pause();
      gift.reset();
    }}>
      <div className={styles.card}>
        <Confetti key={openings} />
        <span ref={present} className={styles.present} aria-hidden="true" />
        <p>{greetings[phase]} Try this move.</p>
        <div aria-live="polite" aria-atomic="true">
          <h2 id={heading}>{moves[move][0]}</h2>
          <p>{moves[move][1]}</p>
        </div>
        {challenges && <a href="/beat-first#challenge=new">Challenge a friend in BeatFirst →</a>}
      </div>
      <div className={styles.controls}>
        <button type="button" onClick={unwrap}>Another move</button>
        <button type="button" onClick={() => dialog.current?.close()}>Close</button>
      </div>
    </dialog>}
  </div>;
}

function campaignPhase() {
  if (ticketDay() > drawDay) return snapshot();
  return hidden ? "hidden" : (snapshot() ?? "new-year");
}

export function WinterCelebration({ hero = false, challenges = false, giveaway = false }: { hero?: boolean; challenges?: boolean; giveaway?: GiveawayMode }) {
  const phase = useSyncExternalStore(subscribe, giveaway ? campaignPhase : snapshot, serverSnapshot);
  if (!phase) return null;
  return <div className={hero ? styles.hero : styles.footer} data-visible={phase !== "hidden"}>
    {phase !== "hidden" && <Party key={giveaway || phase} phase={phase} hero={hero} challenges={challenges} giveaway={giveaway} />}
    {!hero && <button className={styles.toggle} type="button" onClick={toggle}>
      {phase === "hidden" ? "Show decorations" : "Hide decorations"}
    </button>}
  </div>;
}
