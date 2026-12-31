'use client'
import { useState } from 'react'
import type { GrooveReport, Place } from '@/lib/owner-dashboard/groove'
import { activityMatch, locationName } from './locations'
import s from './groove.module.css'

export type PlayerRow=GrooveReport['people'][number]&{play:string}
export default function Players({rows,area,group}:{rows:PlayerRow[];area:Place;group:string}){
 const [query,search]=useState(''),[limit,show]=useState(25)
 const filtered=rows.flatMap(p=>{
   const match=activityMatch(p,area,query)
   return match?[{...p,...match}]:[]
 })
 return <section className={s.card}><div className={s.heading}><h2>Player activity · {filtered.length}</h2>
  <div className={s.inputs}><input type="search" aria-label="Find a dancer or location" placeholder="Find a dancer or location" value={query} onChange={e=>{search(e.target.value);show(25)}}/></div></div>
  {(area.code||group!=='all')&&<p>Showing {group==='guest'?'guests':group==='account'?'signed-in players':'players'}{area.code?' who played in '+locationName(area):''}. Change filters in Player Geography.</p>}
  {group!=='account'&&<p>Each guest row represents one browser. The name and location come from its latest matching visit. Search for an earlier guest name to find that visit.</p>}
  <p>Sorted by total playtime. Totals and last active cover all visits in this period, across all locations. Lessons and battles count starts.</p>
  <div className={s.scroll}><table><thead><tr>{['Dancer','Access','Approx. location','Sessions','Playtime','Lessons','Battles','Last active'].map(x=><th key={x} style={x==='Approx. location'?{textAlign:'left'}:undefined}>{x}</th>)}</tr></thead>
  <tbody>{filtered.slice(0,limit).map((x,i)=><tr key={i}><td>{x.label}</td><td>{x.guest?'Guest browser':'Signed in'}</td><td style={{textAlign:'left'}}>{x.location}</td><td>{x.visits}</td><td>{x.play}</td><td>{x.lessons}</td><td>{x.battles}</td><td>{x.last}</td></tr>)}</tbody></table></div>
  {!filtered.length&&<p>No matching players.</p>}
  {limit<filtered.length&&<button onClick={()=>show(limit+25)}>Show more</button>}
 </section>
}
