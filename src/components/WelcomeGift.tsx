"use client";

import { useEffect, useRef, useState } from "react";
import { Crown, Diamond, Flame, Footprints, Star } from "lucide-react";
import styles from "./WelcomeGift.module.css";

const gifts = {
  neon: ["Neon Sneakers", "Common", "Watch your soles light up with every step.", Footprints],
  cap: ["Starlight Cap", "Uncommon", "Wear a violet cap with a glowing star.", Star],
  fire: ["Fire Trail", "Rare", "Leave a trail of sparks as you walk.", Flame],
  diamond: ["Diamond Chain", "Epic", "Catch the light with a sparkling pendant.", Diamond],
  gold: ["Golden Outfit", "Legendary", "Hit the street in gold with a shimmering aura.", Crown],
} as const;

type Receipt = { signed: boolean; item?: keyof typeof gifts; saved?: boolean; wearing?: boolean; used?: boolean };

function Parcel() {
  return <svg className={styles.parcel} viewBox="0 0 150 132" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="wrap" x2=".6" y2="1">
        <stop stopColor="#c68bff"/><stop offset="1" stopColor="#7844e4"/>
      </linearGradient>
      <linearGradient id="satin" x2=".15" y2="1">
        <stop stopColor="#fff4a5"/><stop offset=".5" stopColor="#ffcc53"/><stop offset="1" stopColor="#ff9e30"/>
      </linearGradient>
    </defs>
    <ellipse cx="75" cy="122" rx="52" ry="7" fill="#100a27" opacity=".5"/>
    <g className={styles.float}>
      <path d="m28 57 94-7v53l-43 19-51-15z" fill="url(#wrap)"/>
      <path d="M79 67v55l43-19V50z" fill="#5423b0"/>
      <path d="m28 58 51 14 43-18v10L79 83 28 67z" fill="#331478" opacity=".55"/>
      <path d="m46 67 15 4v46l-15-5z" fill="url(#satin)"/>
      <path d="m94 69 13-6v47l-13 6z" fill="#ff972e"/>
      <g className={styles.lid}>
        <path d="M22 42 70 26l58 12-49 21z" fill="#d3acff"/>
        <path d="M22 42 79 58v19L22 61z" fill="#a267ff"/>
        <path d="M79 58 128 38v19L79 77z" fill="#7641d4"/>
        <path d="m42 48 52-18 14 4-49 19v18l-17-4z" fill="url(#satin)"/>
        <path d="M41 36 55 31l56 14-15 6z" fill="#ffed83"/>
        <path d="M96 51 111 45v19l-15 6z" fill="#ffae38"/>
        <path d="M74 37C26 44 36-9 63 20L74 37ZM74 37C116 41 115-7 87 19Z" stroke="url(#satin)" strokeWidth="9" strokeLinejoin="round"/>
        <ellipse cx="74" cy="36" rx="11" ry="9" fill="#ffbd40"/>
      </g>
    </g>
    <path className={styles.stars} fill="#fff2ae" d="m13 18 2 8 8 2-8 2-2 8-2-8-8-2 8-2zm113-12 2 10 9 2-9 2-2 10-2-10-9-2 9-2zm10 64 3 11 10 3-10 2-3 11-2-11-10-2 10-3zM17 88l2 6 5 2-5 1-2 7-2-7-5-1 5-2z"/>
  </svg>;
}

async function requestGift(action: string): Promise<Receipt> {
  const res = await fetch("/groove/welcome", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action }), signal: AbortSignal.timeout(18000),
  });
  if (!res.ok) throw Error(String(res.status));
  return res.json();
}

export default function WelcomeGift() {
  const [gift, setGift] = useState<Receipt>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = useRef<Promise<Receipt> | null>(null);
  const actionRef = useRef<HTMLAnchorElement>(null);
  const opened = useRef(false);

  useEffect(() => {
    let current = true;
    function refresh(event?: PageTransitionEvent) {
      if (event && !event.persisted) return;
      if (!status.current || event) status.current = requestGift("status");
      const check = status.current;
      void check.then(data => { if (current && check === status.current && !opened.current) setGift(data); }).catch(() => {});
    }
    refresh();
    window.addEventListener("pageshow", refresh);
    return () => { current = false; window.removeEventListener("pageshow", refresh); };
  }, []);

  async function open() {
    setError("");
    setBusy(true);
    opened.current = true;
    try {
      // Establish the protected guest receipt before asking the server to draw.
      await (status.current ?? requestGift("status")).catch(() => requestGift("status"));
      const data = await requestGift(gift?.item ? "claim" : "open").catch(async err => {
        // If the draw committed but the response was lost, recover it without drawing again.
        const existing = await requestGift("status");
        if (!existing.item || (gift?.item && !existing.saved)) throw err;
        return existing;
      });
      if (!data.item && !data.used) throw Error();
      setGift(data);
      requestAnimationFrame(() => actionRef.current?.focus({ preventScroll: true }));
    } catch (err) {
      setError(err instanceof Error && err.message === "428"
        ? "Allow cookies to keep your gift, then try again."
        : "Couldn’t open your gift. Please try again.");
    } finally {
      setBusy(false);
      opened.current = false;
    }
  }

  const reward = gift?.item && gifts[gift.item];
  const Icon = reward?.[3];
  const claim = gift?.signed && reward && !gift.saved;
  const href = gift?.used ? "/groove?switch=1" : gift?.signed ? "/groove" : "/groove/guest";
  return (
    <div id="welcome-gift" className={styles.card} data-prize={gift?.item}>
      <div className={styles.art} aria-hidden="true">
        {Icon ? <div className={styles.prize}><Icon size={55} strokeWidth={1.65}/></div> : <Parcel />}
      </div>
      <div aria-live="polite" className={styles.copy}>
        <div className={styles.label}>{reward ? reward[1] + (gift.saved ? " · Saved" : " · Welcome gift") : "Free welcome gift"}</div>
        <h3>{reward?.[0] ?? (gift?.used ? "Gift already claimed" : "What’s in your box?")}</h3>
        <p>{gift?.used ? "Sign in to see your saved gift." : reward
          ? reward[2] + (gift.saved ? (gift.wearing ? "" : " Turn it on under Account.") : " Sign in to keep it.")
          : "Open it to get a new look for your dancer. You can try it as a guest."}</p>
        {error && <p role="alert">{error}</p>}
      </div>
      {(!reward && !gift?.used) || claim ?
        <button type="button" disabled={busy} onClick={open}>{busy ? "Opening…" : claim ? "Save My Gift" : "Open My Gift"}</button> :
        <a ref={actionRef} href={href}>{gift?.used ? "Sign In" : "Enter Groove District"} <span aria-hidden="true">→</span></a>}
    </div>
  );
}
