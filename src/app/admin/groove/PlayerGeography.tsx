'use client'

import { useState } from 'react'
import { ArrowUpRight, Earth, MapPin, X } from 'lucide-react'
import type { GrooveReport, Place } from '@/lib/owner-dashboard/groove'
import Players, {type PlayerRow} from './Players'
import WorldMap from './WorldMap'
import {countryName,locationName,regionName,playTime,shortDate,same,within} from './locations'
import s from './groove.module.css'
import g from './geography.module.css'

type Area=GrooveReport['geography'][number]
type Group='all'|'guest'|'account'
type Level='Countries'|'States & regions'|'Cities'
const levels:Level[]=['Countries','States & regions','Cities']
const levelOf=(p:Place):Level=>p.city?'Cities':p.region?'States & regions':'Countries'
const title=(p:Place)=>p.city||regionName(p)||countryName(p.code)
const context=(p:Place)=>p.city?[p.region,p.code].filter(Boolean).join(' · '):p.region?p.code:''
const number=(n:number)=>n.toLocaleString('en-US')
const world={code:'',region:'',city:''}
function stats(place:Pick<Area,'accounts'|'guests'|'guestMs'|'accountMs'>,group:Group){
 const guests=group==='account'?0:place.guests
 const accounts=group==='guest'?0:place.accounts
 const ms=(group==='account'?0:place.guestMs)+(group==='guest'?0:place.accountMs)
 return {guests,accounts,players:guests+accounts,avg:ms/(guests+accounts||1)}
}

function Trend({area,days,group}:{area:Area;days:string[];group:Group}){
 const total=stats(area,group),previous=area.previous&&stats(area.previous,group)
 const daily=area.series.map(([guests,accounts],i)=>({
    day:shortDate(days[i]),...stats({guests,accounts,guestMs:0,accountMs:0},group)
 }))
 const max=Math.max(1,...daily.map(d=>d.players))
 const period=days.length===1?'day':days.length+' days'
 return <div className={g.trend}>
  <div className={g.summary}>
   <div><b>{number(total.players)}</b> {total.players===1?'player':'players'}
    <p>{previous?number(previous.players)+' in the previous '+period:'No earlier data to compare'}</p>
   </div>
   <div className={g.legend}>
    {group!=='account'&&<span><i/>{number(total.guests)} {total.guests===1?'guest':'guests'}</span>}
    {group!=='guest'&&<span><i className={g.signed}/>{number(total.accounts)} signed in</span>}
    <span>{total.players?playTime(total.avg):'—'} avg. play</span>
   </div>
  </div>
  {daily.length>1&&<>
    <div className={g.bars} role="group" aria-label="Daily players with a known location">
     {daily.map((d,i)=>{
       const description=d.day+' · '+d.guests+(d.guests===1?' guest · ':' guests · ')+d.accounts+' signed in'
       return <div key={i} tabIndex={0} aria-label={description} data-side={i<days.length*.4?'left':i>days.length*.6?'right':'center'}>
        <i style={{height:100*d.accounts/max+'%'}} className={g.signed}/>
        <i style={{height:100*d.guests/max+'%'}}/>
        <span>{description}</span>
       </div>
     })}
    </div>
    <div className={g.axis}><span>{daily[0].day}</span><span>Daily players with a location · Peak {number(max)}</span><span>{daily.at(-1)?.day}</span></div>
  </>}
 </div>
}

type Props={days:string[];places:Area[];rows:PlayerRow[]}
export default function PlayerGeography({days,places,rows}:Props){
 const [group,setGroup]=useState<Group>('all')
 const [level,setLevel]=useState<Level>('Countries')
 const [selection,select]=useState<Place>(world)
 const active=places.find(p=>same(p,selection))??places[0]
 const audience=rows.filter(p=>group==='all'||p.guest===(group==='guest'))
 const covered=stats(places[0],group).players
 const areas=places.slice(1).map(p=>({...p,name:title(p),...stats(p,group)}))
   .filter(p=>p.players).sort((a,b)=>b.players-a.players||a.name.localeCompare(b.name,'en'))
 const countries=areas.filter(a=>levelOf(a)==='Countries')
 const rankings=areas.filter(a=>levelOf(a)===level&&
   (level==='Countries'||!active.code||a.code===active.code&&
     (level!=='Cities'||!active.region||a.region===active.region)))
 const players=active.code?audience.filter(p=>p.places.some(place=>within(place,active))):audience
 function choose(place:Place){
   const next=same(place,active)?world:place
   select(next)
   if(!next.code)setLevel('Countries')
   else if(!next.city){
     const children=areas.filter(a=>within(a,next))
     if(!next.region&&children.some(a=>levelOf(a)==='States & regions'))setLevel('States & regions')
     else if(children.some(a=>a.city))setLevel('Cities')
     else setLevel(levelOf(next))
   }
 }
 return <>
 <section className={s.card} aria-label="Player Geography">
   <div className={s.heading}>
    <div className={g.headline}><Earth aria-hidden size={21}/><h2>Player Geography</h2></div>
    <div className={g.group}><select aria-label="Player type" value={group} onChange={e=>{setGroup(e.target.value as Group);choose(world)}}>
     <option value="all">All players</option><option value="guest">Guests</option><option value="account">Signed in</option>
    </select></div>
   </div>
   <p>Location available for {number(covered)} of {number(audience.length)} {audience.length===1?'player':'players'} · {shortDate(days[0])}{days.length>1?' – '+shortDate(days[days.length-1]):''}</p>
   <div className={g.layout}>
    <WorldMap countries={countries} selected={active.code} onSelect={code=>choose({...world,code})}/>
    {covered>0?<div className={g.ranking}>
     <div className={g.tabs} role="group" aria-label="Rank locations by">
      {levels.map(l=><button type="button" key={l} aria-pressed={l===level} onClick={()=>setLevel(l)}>{l}</button>)}
     </div>
     {rankings.length?<div className={g.list} key={level+active.code+active.region}>
      <table aria-label={'Top '+level.toLowerCase()}><thead><tr>
       <th>Location</th><th>Players</th>{group==='all'&&<><th>Guests</th><th>Signed in</th></>}<th>Avg. play</th>
      </tr></thead>
      <tbody>{rankings.map(p=><tr key={JSON.stringify([p.code,p.region,p.city])} data-selected={same(p,active)}>
       <td><button type="button" onClick={()=>choose(p)} aria-pressed={same(p,active)} aria-label={locationName(p)}>
        {p.name}{context(p)&&<span>{context(p)}</span>}</button></td>
       <td><strong>{number(p.players)}</strong></td>
       {group==='all'&&<><td>{number(p.guests)}</td><td>{number(p.accounts)}</td></>}
       <td>{playTime(p.avg)}</td>
      </tr>)}</tbody></table>
     </div>:<p className={g.message}>No {level==='Cities'?'city':'region'} data for this selection. Try another location or view countries.</p>}
    </div>:<div className={g.message}>
      <MapPin size={22} aria-hidden/><h3>No locations recorded yet</h3>
      <p>Earlier sessions still count toward playtime. To test location tracking, play for 30 seconds, then refresh today’s report.</p>
      <a href="/groove" target="_blank" rel="noopener noreferrer">Open Groove District <ArrowUpRight aria-hidden size={15}/></a>
    </div>}
   </div>
   {covered>0&&<>
    <div className={g.scope} aria-live="polite">
     <div><MapPin size={16} aria-hidden/>{locationName(active)}</div>
     {active.code?<button type="button" onClick={()=>choose(world)}><X size={14}/> Clear location</button>:<p>Select a country or place to filter the trend and player list.</p>}
    </div>
    <Trend area={active} days={days} group={group}/>
   </>}
   <p className={g.note}>Locations are approximate. VPNs and mobile networks can shift them. The map and trends include only visits with a known location. Each guest browser or signed-in account counts once per place. Average playtime includes only time recorded there.</p>
 </section>
 <Players rows={players} area={active} group={group} key={JSON.stringify([group,active.code,active.region,active.city])}/>
 </>
}
