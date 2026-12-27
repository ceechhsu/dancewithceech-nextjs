"use client";

import { useEffect, useRef, useState } from "react";
import WelcomeGift from "./WelcomeGift";
import styles from "./HomeGrooveDistrict.module.css";

const scenes = ["Explore", "Style", "Learn", "Battle", "Gifts"];
const sceneSeconds = 3;

function DistrictTour() {
  const video = useRef<HTMLVideoElement>(null);
  const playIntent = useRef<boolean | null>(null);
  const [playing, setPlaying] = useState(false);
  const [scene, setScene] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const clip = video.current;
    if (!clip || failed) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    let visible = false;
    function syncPlayback() {
      if (!clip) return;
      const wantsPlay = playIntent.current ?? !(motion.matches || connection?.saveData);
      if (visible && wantsPlay && !document.hidden) {
        void clip.play().catch(() => { /* Manual play is available if autoplay is blocked. */ });
      } else {
        clip.pause();
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.intersectionRatio >= 0.35;
      syncPlayback();
    }, { threshold: 0.35 });
    observer.observe(clip);
    document.addEventListener("visibilitychange", syncPlayback);
    motion.addEventListener("change", syncPlayback);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
      motion.removeEventListener("change", syncPlayback);
      clip.pause();
    };
  }, [failed]);

  function play(index?: number) {
    const clip = video.current;
    if (!clip) return;
    if (index !== undefined) {
      clip.currentTime = index * sceneSeconds;
      setScene(index);
    }
    playIntent.current = true;
    void clip.play().catch(() => setPlaying(false));
  }

  return (
    <div className={styles.tour} role="group" aria-label="Groove District video tour">
      <div className={styles.screen}>
        <video ref={video} muted playsInline loop preload="none" poster="/groove-home/poster.webp"
          width="1280" height="720"
          aria-label="A dancer crosses the plaza, tries different looks, practices the Two-Step, battles another dancer and opens a gift. Silent game preview."
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
          onError={() => setFailed(true)}
          onTimeUpdate={event => setScene(Math.min(scenes.length - 1, Math.floor(event.currentTarget.currentTime / sceneSeconds)))}>
          <source media="(max-width: 800px)" src="/groove-home/district-mobile.mp4" type="video/mp4" />
          <source src="/groove-home/district.mp4" type="video/mp4" />
        </video>
        {!failed && <button type="button" className={styles.toggle}
          aria-label={playing ? "Pause gameplay preview" : "Play gameplay preview"}
          onClick={() => {
            if (!playing) return play();
            playIntent.current = false;
            video.current?.pause();
          }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d={playing ? "M5 3h5v18H5zM14 3h5v18h-5z" : "M6 2l16 10L6 22z"} />
          </svg>
        </button>}
      </div>
      {!failed && <div className={styles.scenes}>
        {scenes.map((name, index) => (
          <button key={name} type="button" aria-current={index === scene ? "true" : undefined}
            aria-label={`Watch ${name} scene`} onClick={() => play(index)}>{name}</button>
        ))}
      </div>}
    </div>
  );
}

export default function HomeGrooveDistrict() {
  return (
    <section id="groove-district" aria-labelledby="district-title" className={styles.feature}>
      <div className={styles.wrap}>
        <div className={styles.intro}>
          <div className={styles.kicker}>Free 3D dance game <span>Beta</span></div>
          <h2 id="district-title" className={styles.logo}>Groove <span>District</span></h2>
          <p>Can you stay on beat? Pick your dancer, practice the Two-Step, then challenge a friend to a street battle.</p>
        </div>
        <DistrictTour />
        <div className={styles.action}>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- Groove runs in a standalone game document. */}
          <a href="/groove">Play Free <span aria-hidden="true">→</span></a>
          <p>No download or account needed.<br />Sign in to save your progress.</p>
        </div>
        <WelcomeGift />
      </div>
    </section>
  );
}
