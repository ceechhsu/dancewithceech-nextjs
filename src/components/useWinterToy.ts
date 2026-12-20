"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type RefObject } from "react";

// Blender renders. Each frame is 192px square. Fetch only the sheet the visitor uses.
const sheets = new Map<string, Promise<HTMLImageElement | null>>();
function loadSheet(url: string) {
  const cached = sheets.get(url);
  if (cached) return cached;
  const image = new Image();
  image.src = url;
  const pending = image.decode().then(() => image).catch(() => {
    sheets.delete(url);
    return null;
  });
  sheets.set(url, pending);
  return pending;
}

function paint(node: HTMLSpanElement, image: HTMLImageElement, frame: number, cols: number) {
  // Percentages position the first and last frames flush with the element edges.
  const rows = 6;
  const x = (frame % cols) * 100 / (cols - 1);
  const y = Math.floor(frame / cols) * 100 / (rows - 1);
  node.style.backgroundImage = 'url("' + image.src + '")';
  node.style.backgroundSize = (cols * 100) + "% " + (rows * 100) + "%";
  node.style.backgroundPosition = x + "% " + y + "%";
}

function clearFrame(node: HTMLSpanElement | null) {
  if (!node) return;
  node.style.removeProperty("background-image");
  node.style.removeProperty("background-size");
  node.style.removeProperty("background-position");
}

export function useWinterToy(toy: "mittens" | "ribbon" | "gold-dj" | "midnight") {
  const art = useRef<HTMLSpanElement>(null);
  const angle = useRef(0);
  const drag = useRef<{ id: number; x: number; angle: number; moved: boolean } | null>(null);
  const generation = useRef(0);
  const raf = useRef(0);
  const base = "/winter/" + toy;

  useEffect(() => () => {
    generation.current++;
    cancelAnimationFrame(raf.current);
  }, []);

  function reset() {
    generation.current++;
    cancelAnimationFrame(raf.current);
    angle.current = 0;
    clearFrame(art.current);
  }

  function turn(n: number) {
    const next = ((n % 36) + 36) % 36;
    if (next === angle.current) return;
    const current = ++generation.current;
    cancelAnimationFrame(raf.current);
    angle.current = next;
    void loadSheet(base + "-spin.webp").then(sheet => {
      if (sheet && art.current && generation.current === current) paint(art.current, sheet, next, 6);
    });
  }

  function animate(audio: HTMLAudioElement, target: RefObject<HTMLSpanElement | null> = art) {
    reset();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const current = generation.current;
    // Gold DJ spins to Neon Kick using the same 36 views as the drag gesture.
    const dj = toy === "gold-dj";
    void loadSheet(base + (dj ? "-spin.webp" : "-play.webp")).then(sheet => {
      const node = target.current;
      if (!sheet || !node || current !== generation.current) return;
      const start = performance.now();
      let last = -1;
      function tick(now: number) {
        if (!sheet || !node || current !== generation.current) return;
        // Follow the clip while playing. Finish the animation even if sound is blocked.
        const time = audio.paused ? Math.max(audio.currentTime, (now - start) / 1000) : audio.currentTime;
        // Two turns over the eight-beat phrase and its final hit at 118 BPM.
        const progress = Math.min(1, time * 118 / (60 * 8.5));
        const frame = dj
          ? Math.round(72 * (progress - Math.sin(progress * 2 * Math.PI) * .046)) % 36
          : Math.floor(time * 25);
        if ((dj ? progress >= 1 : frame >= 43) || now - start > (dj ? 6000 : 3500)) {
          clearFrame(node);
          return;
        }
        if (frame !== last) paint(node, sheet, frame, dj ? 6 : 8);
        last = frame;
        raf.current = requestAnimationFrame(tick);
      }
      tick(start);
    });
  }

  const controls: ButtonHTMLAttributes<HTMLButtonElement> = {
    "aria-description": "Drag sideways or use the arrow keys to turn. Press Home to face forward.",
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return;
      drag.current = {id:e.pointerId, x:e.clientX, angle:angle.current, moved:false};
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove(e) {
      const start = drag.current;
      if (!start || start.id !== e.pointerId || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
      const dx = e.clientX - start.x;
      if (!start.moved && Math.abs(dx) < 6) return;
      start.moved = true;
      turn(start.angle + Math.round(dx / 4));
    },
    onPointerCancel() { drag.current = null; },
    onClickCapture(e) {
      if (drag.current?.moved && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
      drag.current = null;
    },
    onKeyDown(e) {
      if (e.key === "Home") reset();
      else if (e.key === "ArrowLeft") turn(angle.current - 1);
      else if (e.key === "ArrowRight") turn(angle.current + 1);
      else return;
      e.preventDefault();
    },
  };
  return { art, controls, animate, reset };
}
