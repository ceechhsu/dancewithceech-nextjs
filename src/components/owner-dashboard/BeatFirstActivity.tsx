'use client'
import {useState} from 'react'
import {AudioLines, CalendarDays, Clock, LockKeyhole, Play, RefreshCw, Timer, Users} from 'lucide-react'
import type {ActivityReport} from '@/lib/owner-dashboard/beatfirst-activity'
import {lessons} from '../../../studio/lessons'
import s from './BeatFirstReport.module.css'

const dates=['Today','Yesterday','7 days','30 days']
const modes=['Plays','Completed','Active time']
const groups=['By level','By day','By player type']
const pct=(n:number,d:number)=>d?Math.round(100*n/d)+'%':'—'
function time(ms:number) {
  const n=Math.round(ms/1000)
  return (n>=3600?Math.floor(n/3600)+'h ':'')+(n>=60?Math.floor(n/60)%60+'m ':'')+n%60+'s'
}
const short=(day:string)=>Number(day.slice(5,7))+'/'+Number(day.slice(8))
const stamp=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles'})
const dayLabel=(d:string)=>new Date(d+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric',year:'numeric'})
function Comparison({report}:{report:ActivityReport}) {
  const {baseline:a,trial:b}=report.comparison
  const metrics=[
    ['first','First Level 1 starts'],['passed1','Passed Level 1'],['started2','Started Level 2'],
    ['passed2','Passed Level 2'],['signed','Signed in during play'],['started3','Started Level 3'],['returned','Returned next day'],
  ] as const
  const state={setup:'Starts Dec 20',baseline:'Baseline in progress',trial:'Trial in progress',complete:'Trial ended'}
  if(report.phase==='complete' && report.periods[0].days[0]>='2027-02-18') return <section className={s.block}><h2>Level 2 trial closed</h2><p>Baseline records have begun to expire. The full comparison is no longer available.</p></section>
  return <section className={s.block}>
    <h2>How many players reach Level 2?</h2>
    <p>{state[report.phase]} · The trial changes both the pass marks and when guests sign in. Dates are Pacific time.</p>
    <div className={s.scroll}><table className={s.data+" "+s.compare}><thead><tr><th>First session</th><th>Baseline<small>Dec 20–26</small></th><th>Trial<small>Dec 27–Jan 9</small></th><th>Change</th></tr></thead>
    <tbody>{metrics.map(([key,label])=>{
      const da=key==='returned'?a.eligible:a.first, db=key==='returned'?b.eligible:b.first
      const diff=da&&db?Math.round(1000*(b[key]/db-a[key]/da))/10:0
      const cell=(n:number,d:number)=>!d?'—':key==='first'?n:n+' / '+d+' · '+pct(n,d)
      return <tr key={key} data-focus={key==='started2'||key==='returned'}><th>{label}</th><td>{cell(a[key],da)}</td><td>{cell(b[key],db)}</td>
        <td>{da&&db&&key!=='first'?(diff>0?'+':'')+diff+' pp':'—'}</td></tr>
    })}</tbody></table></div>
    <p>First observed players who began on Level 1. The same tab session ends after 30 idle minutes. Next-day rates include only players with a full following day. Changes are in percentage points.</p>
  </section>
}
export default function BeatFirstActivity({report,asOf}:{report:ActivityReport|null;asOf:string}) {
  const [range,choose]=useState(0)
  const [mode,measure]=useState(0)
  const [group,groupBy]=useState(0)
  const [sort,order]=useState<'ms'|'plays'>('ms')
  const [query,search]=useState('')
  const [all,expand]=useState(false)
  const [more,show]=useState(false)
  if(!report) return <div role="alert">Play activity is unavailable. Refresh to retry. Saved scores are listed separately.</div>
  const {days,total:t,bins,byDay,levels,types,people}=report.periods[range]
  const metric=(['plays','completed','ms'] as const)[mode]
  const peak=Math.max(1,...bins.map(([a,b])=>a[metric]+b[metric]))
  const total=people.length
  const share=t.players?100*total/t.players:0
  const ranked=people.slice().sort((a,b)=>b[sort]-a[sort]||b.ms-a.ms||b.plays-a.plays||a.label.localeCompare(b.label))
  const found=ranked.map((p,i)=>({...p,rank:i+1})).filter(p=>p.label.toLowerCase().includes(query.toLowerCase().trim()))
  const longest=ranked.reduce((max,x)=>Math.max(x.ms,max),1)
  const rows=[levels,byDay,types][group]
  const max=Math.max(...rows.map(r=>r.plays),1)
  const hour=days.length===1
  const label=(i:number)=>hour?(i%12||12)+(i<12?'am':'pm'):short(days[i])
  const display=(n:number)=>mode===2?time(n):n
  return <div className={s.view}>
    <div className={s.meta}><span><LockKeyhole size={14}/>Owner only · BeatFirst V2</span>
      <button onClick={()=>location.reload()}><RefreshCw size={14}/> Refresh</button></div>
    <header className={s.head}><div><h1 className={s.title}><AudioLines size={42}/>BeatFirst activity</h1>
      <p><CalendarDays size={14} style={{display:'inline'}}/> {hour?dayLabel(days[0]):short(days[0])+' – '+short(days[days.length-1])} · Updated {stamp.format(new Date(asOf))} PT</p></div>
      <div className={s.switcher} role="group" aria-label="Date range">{dates.map((d,i)=><button key={d} aria-pressed={range===i} onClick={()=>{choose(i);expand(false);show(false)}}>{d}</button>)}</div></header>
    <div className={s.metrics}>
      <div><Users/> Est. unique players<strong>{t.players}</strong><small>{total} signed in · {t.players-total} guests</small></div>
      <div><Play/> Total plays<strong>{t.plays}</strong><small>{t.completed} completed · {pct(t.completed,t.plays)}</small></div>
      <div><Clock/> Active play time<strong>{time(t.ms)}</strong><small>Time in rounds only</small></div>
      <div><Timer/> Avg. time per player<strong>{t.players?time(t.ms/t.players):'—'}</strong><small>{t.players?(t.plays/t.players).toFixed(1)+' plays per player':'No plays recorded'}</small></div>
    </div>
    <div className={s.plots}>
      <article><div className={s.row}><h2>{modes[mode]} by {hour?'hour':'day'}</h2>
        <select aria-label="Chart metric" value={mode} onChange={e=>measure(+e.target.value)}>{modes.map((m,i)=><option value={i} key={m}>{m}</option>)}</select></div>
        <p><i className={s.dot}/> Signed in　<i className={s.dotGuest}/> Guest</p>
        <div className={s.bars}>{bins.map(([a,b],i)=>{
          const info=label(i)+' · '+display(a[metric])+' signed in · '+display(b[metric])+' guest'
          return <div key={i} title={info} aria-label={info}>
            <i style={{height:100*a[metric]/peak+'%'}}/><i style={{height:100*b[metric]/peak+'%'}}/>
            {i%(hour?4:days.length===7?1:5)===0&&<small>{label(i)}</small>}</div>
        })}<span>{t.plays?'Peak · '+display(Math.max(...bins.map(([a,b])=>a[metric]+b[metric]))):'No plays recorded in this period'}</span></div>
      </article>
      <article><h2>Player breakdown</h2><p>Guests are estimated by browser</p>
        <div className={s.ring} style={{background:t.players?'conic-gradient(var(--gold) '+share+'%,#ac9bff 0)':'#33333d'}}>
          <div>{pct(total,t.players)}<small>Signed in</small></div></div>
        <div className={s.row}><a href="#ranking"><i className={s.dot}/> Signed in ↓</a><b>{total}　{pct(total,t.players)}</b></div>
        <div className={s.row}><span><i className={s.dotGuest}/> Guests</span><b>{t.players-total}　{pct(t.players-total,t.players)}</b></div>
      </article>
    </div>
    <section className={s.block} id="ranking">
      <div className={s.row}><div><h2>Signed-in players ({total})</h2><p>{dates[range]} · Ranked by {sort==='ms'?'active play time':'rounds played'}</p></div>
        <input type="search" placeholder="Find a player" aria-label="Find a signed-in player" value={query} onChange={e=>search(e.target.value)}/>
        <select value={sort} aria-label="Rank players by" onChange={e=>order(e.target.value==='ms'?'ms':'plays')}><option value="ms">Most active time</option><option value="plays">Most plays</option></select>
      </div>
      <div className={s.scroll}><table className={s.data+" "+s.ranks}><thead><tr><th>Rank</th><th>Player</th><th>Days played</th><th>Highest level</th><th>Completed</th><th>Plays {sort==='plays'?'↓':''}</th><th>Active time {sort==='ms'?'↓':''}</th></tr></thead>
        <tbody>{found.slice(0,all?undefined:5).map(p=><tr key={p.rank}><td>{p.rank}</td><th>{p.label}</th><td>{p.days}</td><td>{p.highest}</td><td>{p.completed}</td><td>{p.plays}</td>
          <td><meter value={p.ms} max={longest}/>{time(p.ms)}</td></tr>)}
        {!found.length&&<tr><th colSpan={7}>{query?'No matching players.':'No signed-in players in this period.'}</th></tr>}</tbody>
      </table></div>
      {found.length>5&&<button className={s.expand} onClick={()=>expand(!all)}>{all?'Show top five ↑':'Show all '+found.length+' players ↓'}</button>}
    </section>
    <Comparison report={report}/>
    <section className={s.block}>
      <div className={s.row}><h2>Play details</h2><div className={s.switcher}>{groups.map((d,i)=><button key={d} aria-pressed={group===i} onClick={()=>{groupBy(i);show(false)}}>{d}</button>)}</div></div>
      <div className={s.scroll}><table className={s.data}><thead><tr><th>{['Level & track','Date','Player type'][group]}</th><th>Players</th><th>Plays</th><th>Completed</th><th>Active time</th><th>Avg. per player</th></tr></thead>
        <tbody>{rows.slice(0,more||group?undefined:5).map((r,i)=><tr key={i}><th>{group===0?<div className={s.song}>{i+1}
          <i style={{backgroundImage:'url(/beatfirst-v2/cover-'+i%12+'.webp)'}}/><div>{lessons[i].title}<small>{lessons[i].move} · {lessons[i].beats} beats</small></div></div>
          :group===1?dayLabel(days[i]):i?'Guest':'Signed in'}</th><td>{r.players}</td><td><meter value={r.plays} max={max}/>{r.plays}</td>
          <td>{r.completed}</td><td>{time(r.ms)}</td><td>{r.players?time(r.ms/r.players):'—'}</td></tr>)}</tbody>
      </table></div>
      {group===0&&<button className={s.expand} onClick={()=>show(!more)}>{more?'Show five levels ↑':'Show all 24 levels ↓'}</button>}
    </section>
    <details className={s.block}><summary>How these numbers work</summary>
      <p>Tracking begins December 19, 2026. Earlier dates have no play data. A play starts on the first beat. Active time ends at completion or interruption. Missing end events add no time. Demos, count-ins, breaks and known signed-in test accounts are excluded.</p>
      <p>Guest estimates depend on browser storage. Guest play in the same session as a sign-in counts toward that account. The chart and player-type rows use sign-in status at the start of each round, so one person can appear in both rows. Unmatched accounts have no current directory email. Activity records expire after 60 days.</p>
    </details>
  </div>
}
