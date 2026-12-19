'use client'
import { useMemo, useState } from 'react'
import { ChevronDown, LockKeyhole, RefreshCw, Search } from 'lucide-react'
import { report, type Snapshot } from '../../lib/owner-dashboard/beatfirst'
import s from './BeatFirstReport.module.css'

const stamp = new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles'})
const date = (iso:string) => stamp.format(new Date(iso))
function time(n:number) {
  const sec = Math.round(n)
  if (sec>=3600) return Math.floor(sec/3600)+'h '+Math.floor(sec%3600/60)+'m'
  return Math.floor(sec/60)+'m '+sec%60+'s'
}
const formatDay = (day:string) => Number(day.slice(5,7))+'/'+Number(day.slice(8))
export default function BeatFirstReport({data,demo=false}:{data:Snapshot;demo?:boolean}) {
  const [range,setRange] = useState(7)
  const [showOwner,setShowOwner] = useState(false)
  const [query,setQuery] = useState('')
  const [level,setLevel] = useState(0)
  const stats = useMemo(()=>report(data,range,showOwner),[data,range,showOwner])
  const max = Math.max(1,...stats.daily.map(([,n])=>n))
  const top = Math.max(1,...stats.levels.map(v=>v.count))
  const filtered = stats.people.filter(p=>p.label.toLowerCase().includes(query.trim().toLowerCase()) && (!level||p.levels.some(v=>v.level===level)))
  const returning = stats.people.filter(p=>p.active>1).length
  return <section className={s.view}>
    <div className={s.meta}><span><LockKeyhole size={14}/>{demo?'Design preview · Sample data':'Owner only · BeatFirst V2'}</span>
      {!demo&&<button onClick={()=>location.reload()}><RefreshCw size={14}/> Refresh</button>}</div>
    <header className={s.head}><div><h2>Saved score history</h2><p>Saved rounds through {date(data.asOf)} PT</p></div>
      <div className={s.switcher} role="group" aria-label="Date range">{[1,7,30].map(n=><button key={n} aria-pressed={range===n} onClick={()=>setRange(n)}>{n===1?'Today':n+' days'}</button>)}</div>
    </header>
    <div className={s.metrics}>
      <div>Signed-in players<strong>{stats.people.length}</strong><small>{range>1?returning+' on multiple days':'With saved rounds'}</small></div>
      <div>Rounds<strong>{stats.rounds.toLocaleString('en-US')}</strong><small>{stats.people.length?(stats.rounds/stats.people.length).toFixed(1)+' per player':'No saved rounds'}</small></div>
      <div>Avg. score<strong>{stats.average?.toFixed(1)??'—'}</strong><small>Saved rounds only</small></div>
      <div>Music time<strong>{time(stats.duration)}</strong><small>Estimated from rounds</small></div>
    </div>
    {data.directoryAvailable?<label className={s.toggle}><input type="checkbox" checked={showOwner} onChange={e=>setShowOwner(e.target.checked)}/> Include owner and test accounts</label>:<p role="alert">Sign-in directory unavailable. All accounts are included without names.</p>}
    <div className={s.grid}>
      <article><h2>Rounds by day</h2><p>Pacific time · Includes today</p>
        <div className={s.chart}>{stats.daily.map(([d,n],i)=><div key={d} title={formatDay(d)+' · '+n+' rounds'} aria-label={formatDay(d)+' · '+n+' rounds'}>
          {range!==30&&<small>{n}</small>}<i style={{height:n?Math.max(3,n/max*100):2,opacity:n?1:0.25}}/>
          <small>{range!==30||i%7===0?formatDay(d):''}</small></div>)}</div>
      </article>
      <article><h2>Rounds by level</h2><p>Select a level to filter the player list.</p>
        <div className={s.matrix}>{stats.levels.map(l=><button key={l.level} title={'Level '+l.level+' · '+l.count+' rounds'} aria-label={'Level '+l.level+', '+l.count+' rounds'} aria-pressed={l.level===level} onClick={()=>setLevel(l.level===level?0:l.level)} style={{backgroundColor:'rgba(253,181,21,'+(.02+.36*l.count/top)+')'}}>{l.level}</button>)}</div>
        <p aria-live="polite">{level?('L'+level+' · '+stats.levels[level-1].count+' rounds · '+stats.levels[level-1].passed+' of '+stats.levels[level-1].players+' players passed'):'Brighter cells mean more rounds.'}</p>
      </article>
    </div>
    <div className={s.tools}><div><h2>Players ({filtered.length})</h2><p>Open a player for scores by level.</p></div>
      {level>0&&<button onClick={()=>setLevel(0)}>Level {level} ×</button>}
      <label><Search size={16}/><input type="search" aria-label="Find a player" placeholder="Find a player" value={query} onChange={e=>setQuery(e.target.value)}/></label>
    </div>
    <div className={s.list}>
      {!filtered.length&&<p>{query||level?'No matching players.':'No saved player rounds in this period.'}</p>}
      {filtered.map(p=><details key={p.label}>
        <summary><div><b>{p.label}</b><small>Last save · {date(p.recent.last)} PT</small></div>
          <div><small>Rounds</small>{p.count}</div><div><small>Days</small>{p.active}</div><div><small>Music</small>{time(p.seconds)}</div>
          <div><small>Highest</small>L{p.highest}</div><div><small>Avg.</small>{p.avg.toFixed(1)}</div><div><small>Best</small>{p.best}</div><ChevronDown size={17}/></summary>
        <div className={s.detail}><p>Latest score · {p.recent.latest}/100 on Level {p.recent.level}</p>
        <table><thead><tr>{['Level','Rounds','Avg.','Best','Latest'].map(h=><th key={h}>{h}</th>)}</tr></thead>
          <tbody>{p.levels.map(l=><tr key={l.level} data-current={level===l.level}><td>{l.level}</td><td>{l.count}</td><td>{(l.total/l.count).toFixed(1)}</td><td>{l.best}</td><td>{l.latest}</td></tr>)}</tbody>
        </table></div>
      </details>)}
    </div>
    <footer><b>Account scores only</b><p>Guest passes saved at sign-in can appear here. See play activity for actual starts.</p>
    <p>Music time uses the beats and tempo of completed rounds. It excludes demos, count-ins and breaks. Days use save times, which can be later than play. Unmatched accounts may include tests.</p></footer>
  </section>
}
