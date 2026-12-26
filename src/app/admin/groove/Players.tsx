'use client'
import { useState } from 'react'
import type { GrooveReport } from '@/lib/owner-dashboard/groove'
import s from './groove.module.css'

export default function Players({rows}:{rows:(GrooveReport['people'][number]&{play:string})[]}){
 const [query,search]=useState(''),[group,filter]=useState('all'),[limit,show]=useState(25)
 const filtered=rows.filter(p=>(group==='all'||p.guest===(group==='guest'))&&p.label.toLowerCase().includes(query.trim().toLowerCase()))
 return <section className={s.card}><div className={s.heading}><h2>Player activity · {filtered.length}</h2>
  <div className={s.inputs}><input type="search" aria-label="Find a dancer" placeholder="Find a dancer" value={query} onChange={e=>search(e.target.value)}/>
  <select aria-label="Player type" value={group} onChange={e=>filter(e.target.value)}><option value="all">All players</option><option value="guest">Guests</option><option value="account">Signed in</option></select></div></div>
  <p>Sorted by active time. Lessons and battles count starts. Each multiplayer round counts once for each participant.</p>
  <div className={s.scroll}><table><thead><tr>{['Dancer','Access','Sessions','Playtime','Lessons','Battles','Last active'].map(x=><th key={x}>{x}</th>)}</tr></thead>
  <tbody>{filtered.slice(0,limit).map((x,i)=><tr key={i}><td>{x.label}</td><td>{x.guest?'Guest':'Signed in'}</td><td>{x.visits}</td><td>{x.play}</td><td>{x.lessons}</td><td>{x.battles}</td><td>{x.last}</td></tr>)}</tbody></table></div>
  {!filtered.length&&<p>No matching players.</p>}
  {limit<filtered.length&&<button onClick={()=>show(limit+25)}>Show more</button>}
 </section>
}
