"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronDown, Mail, Play, Ticket, Video, X } from "lucide-react";
import { firstDay, lastDay, ticketDay } from "@/lib/golden-ticket-window";
import s from "./GoldenTicket.module.css";

const prizes = [
  ["1st", "60", "Private lesson", "Work through your moves and take home a practice plan."],
  ["2nd", "30", "Focused coaching", "Pick a move and practice it with Ceech."],
  ["3rd", "10", "Quick tune-up", "Get one correction and a drill you can repeat."],
];
const dates = ["Dec 30", "Dec 31", "Jan 1", "Jan 2", "Jan 3", "Jan 4", "Jan 5"];
type Entry = { pending?: boolean; verified: boolean; days: string[]; today: string };
type Step = "prizes" | "email" | "verify" | "tickets";
type Action = "status" | "send" | "verify" | "forget" | "claim";

function Rules() {
  return <details className={s.rules}>
    <summary>How the drawing works <ChevronDown size={18} aria-hidden /></summary>
    <ol>
      <li><b>Who can enter.</b> Adults 18 and older. Entry is free. No purchase, newsletter signup or game account required.</li>
      <li><b>Get your first ticket.</b> Enter your email and confirm the six-digit code. Only verified entries count. Use the same email each day.</li>
      <li><b>Come back daily.</b> Open the gift and claim one ticket per person each day from December 30, 2026 through January 5, 2027. A new day starts at midnight Pacific. Keep your previous tickets even if you miss a day. Seven tickets maximum.</li>
      <li><b>Three winners.</b> Entries close January 5 at 11:59 p.m. Pacific. At noon Pacific on January 6, three tickets will be drawn at random, starting with first prize. Each ticket has the same chance. Once a person wins, their remaining tickets come out of the drawing. Odds depend on the number of eligible entries.</li>
      <li><b>Check your email.</b> Winners have 72 hours from the time their notification is sent to reply with a video of themselves dancing or a private link Ceech can open. If a winner misses the deadline, another ticket will be drawn for that prize.</li>
      <li><b>Meet online.</b> Ceech will review your video before your live, one-on-one session. Your entry email is for verification and prize coordination. Your video stays private.</li>
    </ol>
  </details>;
}

function Explainer() {
  const player = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  if (failed) return <p className={s.detail}>The video couldn’t load. All the prizes and rules are below.</p>;
  return <div className={s.film}>
    <video ref={player} preload="none" playsInline controls={playing}
      poster="/winter/golden-ticket.webp" src="/winter/golden-ticket.mp4"
      aria-label="How to win private dance coaching with Ceech" onEnded={() => setPlaying(false)}
      onError={() => setFailed(true)}>
      <track kind="captions" srcLang="en" label="English" src="/winter/golden-ticket.vtt" />
    </video>
    {!playing && <button type="button" aria-label="Play the 30-second giveaway video" onClick={() => {
      setPlaying(true);
      player.current?.play().catch(() => setPlaying(false));
    }}><span><Play size={15} fill="currentColor" aria-hidden /> Watch · 0:30</span></button>}
  </div>;
}

export default function GoldenTicket({onDismiss, preview}: {onDismiss: () => void; preview: boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const heading = useId();
  const [step, setStep] = useState<Step>("prizes");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [entry, setEntry] = useState<Entry>(() => ({verified:false,days:[],today:ticketDay()}));
  const [busy, setBusy] = useState<Action|null>("status");
  const [error, setError] = useState("");
  const pending = useRef<AbortController | null>(null);
  const early = entry.today < firstDay, closed = entry.today > lastDay;
  const claimed = entry.days.includes(entry.today);
  const open = !early && !closed;

  const move = useCallback((next:Step) => {
    setError("");
    setStep(next);
    if (content.current) content.current.scrollTop = 0;
  }, []);
  const request = useCallback(async (action:Action, input:Record<string,unknown>={}) => {
    if (pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    const timer = setTimeout(() => controller.abort(), 16000);
    setBusy(action);
    setError("");
    try {
      const response = await fetch("/api/golden-ticket", {
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({action,...input}), signal:controller.signal, cache:"no-store",
      });
      const data = await response.json();
      if (pending.current !== controller) return;
      if (!response.ok) {
        if (response.status===401 && action==="claim") move("email");
        if (response.status===409) {
          setEntry(e=>({...e,today:ticketDay()}));
          move("prizes");
        }
        setError(data.error || "Please try again.");
        return;
      }
      if (action==="send" && data.sent) {
        setCode("");
        setEntry(e=>({...e,pending:true}));
        move("verify");
      } else if (Array.isArray(data.days) && typeof data.today==="string") {
        setEntry(data);
        if (action!=="status") {
          setCode("");
          setEmail("");
          setAccepted(false);
          move(data.verified?"tickets":"prizes");
        }
      } else throw Error();
    } catch {
      if (pending.current===controller) setError("We couldn’t connect. Please try again.");
    } finally {
      clearTimeout(timer);
      if (pending.current===controller) {
        pending.current=null;
        setBusy(null);
      }
    }
  }, [move]);

  useEffect(() => {
    const modal = dialog.current;
    modal?.showModal();
    const refresh = () => { void request("status"); };
    refresh();
    const checkDay = () => {
      if (!document.hidden && ticketDay()!==entry.today) refresh();
    };
    const timer = setInterval(checkDay, 30000);
    document.addEventListener("visibilitychange",checkDay);
    return () => {
      document.removeEventListener("visibilitychange",checkDay);
      clearInterval(timer);
      pending.current?.abort();
      pending.current=null;
      modal?.close();
    };
  }, [request,entry.today]);

  useEffect(() => {
    content.current?.querySelector<HTMLElement>("h2")?.focus({preventScroll:true});
  }, [step]);

  const eligible = <p className={s.videoNote}><Video size={19} aria-hidden />
    <span><b>All three winners must send a dance video.</b> Reply to your winner email within 72 hours with your video or a private link for Ceech to evaluate. You don’t need a video to enter.</span>
  </p>;
  const primary = step==="email" ? (early?"Opens Dec 30":closed?"Entries closed":"Email me a code")
    : step==="verify" ? "Verify and claim ticket"
    : entry.verified ? (claimed || !open ? "View my tickets" : "Claim today’s ticket")
    : early ? (preview ? "Preview entry form" : "View entry form") : closed ? "Entries closed" : entry.pending ? "Enter your code" : "Enter with email";
  return <dialog className={s.modal} ref={dialog} aria-labelledby={heading}
    onCancel={event=>{event.preventDefault();onDismiss();}}>
    <div className={s.top}>
      {step!=="prizes" && <button type="button" aria-label="Back" disabled={!!busy} onClick={()=>move(step==="verify"?"email":"prizes")}><ArrowLeft size={21}/></button>}
      <span><Ticket size={19} aria-hidden /> Golden Ticket</span>{preview && <small>Preview</small>}
      <button type="button" aria-label="Close giveaway" onClick={onDismiss}><X size={22}/></button>
    </div>
    <form className={s.body} onSubmit={event=>{
      event.preventDefault();
      if (busy) return;
      if (step==="prizes") {
        if (entry.verified && !claimed && open) void request("claim");
        else move(entry.verified?"tickets":entry.pending && open?"verify":"email");
      } else if (step==="email" && open) void request("send",{email:email.trim(),accepted});
      else if (step==="verify" && open) void request("verify",{code,email:email.trim() || undefined});
      else if (step==="tickets" && !claimed && open) void request("claim");
    }}>
      <div ref={content} className={s.scroller}>
        {step==="prizes" && <>
          <Explainer />
          <div className={s.content}>
            <h2 tabIndex={-1} id={heading}>Win a private dance lesson</h2>
            <p className={s.detail}>Three winners get live, one-on-one coaching online with Ceech.</p>
            <ol className={s.prizes}>{prizes.map(([rank,time,name,description])=>
              <li key={rank}><span className={s.rank}>{rank}</span><span className={s.time}>{time}<small>min</small></span>
              <div><b>{name}</b><p>{description}</p></div></li>)}</ol>
            <h3>How to enter</h3>
            <p>Verify your email for your first free ticket. Come back each day to claim another, up to seven. Three different winners will be drawn at random and notified by email.</p>
            {eligible}
            <Rules/>
          </div>
        </>}
        {step==="email" && <div className={s.content}>
          <h2 tabIndex={-1} id={heading}>Claim your first ticket</h2>
          <p className={s.detail}>Enter once a day, December 30 through January 5. Each ticket gives you another chance to win.</p>
          {eligible}
          <label className={s.field}>Email address
            <input value={email} required type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} onChange={e=>setEmail(e.target.value)} />
          </label>
          <p className={s.hint}>We’ll send a six-digit code to verify your email. You won’t be added to a mailing list.</p>
          <label className={s.agree}><input type="checkbox" required checked={accepted} onChange={e=>setAccepted(e.target.checked)} />
            <span>I’m 18 or older and agree to the rules, including the 72-hour video deadline if I win.</span></label>
          <Rules/>
        </div>}
        {step==="verify" && <div className={s.content}>
          <Mail size={30} aria-hidden />
          <h2 tabIndex={-1} id={heading}>Check your email</h2>
          <p>Enter the code sent to {email ? <b>{email}</b> : "your email"} in this browser within 10 minutes. Your ticket counts once you verify.</p>
          <label className={s.field}>Six-digit code
            <input value={code} required inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" placeholder="000000" onChange={e=>setCode(e.target.value.replace(/\D/g,""))}/>
          </label>
          {email && accepted && <button className={s.link} type="button" disabled={!!busy} onClick={()=>request("send",{email:email.trim(),accepted})}>Send another code</button>}
          <button className={s.link} type="button" disabled={!!busy} onClick={()=>move("email")}>{email ? "Change email" : "Enter email for a new code"}</button>
        </div>}
        {step==="tickets" && <div className={s.content}>
          <h2 id={heading} tabIndex={-1}>You have {entry.days.length} {entry.days.length===1?"ticket":"tickets"}</h2>
          <ol className={s.stamps}>{dates.map((d,i)=>{
            const day=new Date(Date.parse(firstDay+"T12:00:00Z")+86400000*i).toISOString().slice(0,10);
            const earned=entry.days.includes(day);
            return <li key={d} data-earned={earned} aria-label={d+(earned?" claimed":" unclaimed")}>{earned?<Check size={18}/>:<Ticket size={18}/>}{d}</li>;
          })}</ol>
          <p role="status">{closed || entry.today===lastDay && claimed ? "Watch your inbox for the drawing." : claimed ? "Today’s ticket is in. Come back after midnight Pacific to claim your next one." : "Your next ticket is ready."}</p>
          {eligible}
          <Rules/>
          <button className={s.link} type="button" disabled={!!busy} onClick={()=>request("forget")}>Forget this browser</button>
        </div>}
      </div>
      <div className={s.bottom}>
        <p><b>Dec 30 – Jan 5</b> · Closes 11:59 p.m. Pacific<br />Drawing January 6, 2027 at noon Pacific</p>
        {error && <p role="alert">{error}</p>}
        {step==="tickets" && (claimed || !open) ?
          <button type="button" className={s.primary} onClick={onDismiss}>Done <Check size={18} aria-hidden /></button> :
          <button type="submit" className={s.primary} disabled={!!busy || (!open && step!=="prizes") || (closed && !entry.verified)}>
            {busy && busy!=="status" ? "Please wait…" : primary}<ArrowRight size={18} aria-hidden />
          </button>}
        <small>Free · 18+ · {preview ? "Preview tickets don’t enter a real drawing" : "No purchase necessary"}</small>
      </div>
    </form>
  </dialog>;
}
