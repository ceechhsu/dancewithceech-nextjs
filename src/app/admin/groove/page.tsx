/* eslint-disable @next/next/no-html-link-for-pages */
import { Clock3, Gamepad2, RefreshCw, Timer, UserCheck, Users } from 'lucide-react'
import GoogleLogin from '@/components/attendance/GoogleLogin'
import OwnerSidebar from '@/components/owner-dashboard/OwnerSidebar'
import { OwnerDashboardError } from '@/lib/owner-dashboard/server'
import { loadGrooveReport } from '@/lib/owner-dashboard/groove-server'
import { shift,type GrooveReport } from '@/lib/owner-dashboard/groove'
import base from '@/components/owner-dashboard/Dashboard.module.css'
import s from './groove.module.css'
import Players from './Players'

export const dynamic='force-dynamic'
export const metadata={title:'Groove District Analytics | Dance With Ceech',robots:{index:false,follow:false}}
const short=(day:string)=>new Date(day+'T12:00Z').toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'numeric'})
const time=(n:number)=>n>=3600000?Math.floor(n/3600000)+'h '+Math.floor(n/60000%60)+'m':n>=60000?Math.floor(n/60000)+'m '+Math.floor(n/1000%60)+'s':Math.floor(n/1000)+'s'
const pct=(num:number,den:number)=>den?Math.round(num*100/den)+'%':'—'
const hour=(h:number)=>(h%12||12)+(h<12?' AM':' PM')
const link=(day:string)=>'/admin/groove?end='+day

function Ranking({title,rows,unit}:{title:string;rows:{name:string;visits:number}[];unit:string}){
 return <section className={s.card}><h2>{title}</h2><p>{unit}</p>
 {rows.map(r=><div className={s.rank} key={r.name}><span>{r.name}</span><strong>{r.visits}</strong>
 <div><i style={{width:100*r.visits/Math.max(1,rows[0].visits)+'%'}}/></div></div>)}</section>
}

function Report({report:r,preview,now}:{report:GrooveReport;preview:boolean;now:string}){
 const {totals:t,days,today}=r
 const max=Math.max(1,...r.hours),peak=Math.max(...r.hours)
 const headers=[['Guest browsers',t.guests,Users],['Signed in',t.accounts,UserCheck],['Sessions',t.sessions,Gamepad2],
  ['Avg. per player',time(t.avg),Timer],['Total active',time(t.ms),Clock3]] as const
 const previous=shift(today,-1)
 return <div className={s.page}>
  <div className={s.heading}><div><small>{preview?'PRIVATE PREVIEW':'LIVE BETA'}　/　GAME ANALYTICS</small>
   <h1>Groove District</h1></div>
   <a className={s.refresh} href={'/admin/groove?days='+days.length+'&end='+r.end}><RefreshCw size={14}/> Refresh</a></div>
  <div className={s.controls}><div>{[['Today',today,1],['Yesterday',previous,1],['7 days',today,7],['30 days',today,30]].map(([label,end,len])=>
    <a key={label} aria-current={r.end===end&&days.length===len?'page':undefined} href={link(String(end))+'&days='+len}>{label}</a>)}</div>
   <p>{short(r.first)}{days.length>1?' – '+short(r.end):''} · Pacific time · Updated {new Date(now).toLocaleTimeString('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'2-digit'})}</p></div>
  {!t.sessions&&<p className={s.empty}>No play recorded for this period. Tracking starts when a player enters the updated game. <a href="/groove">Open Groove District ↗</a></p>}
  <div className={s.tiles}>{headers.map(([name,value,Icon])=><article key={name}><p><Icon size={16}/>{name}</p><strong>{value}</strong></article>)}</div>
  <div className={s.two}>
   <section className={s.card}><h2>Peak hours</h2>
    <p>{peak?r.hours.flatMap((v,h)=>v===peak?[hour(h)]:[]).join(', ')+' · '+time(peak)+' of play':'No active minutes yet'}</p>
    <div className={s.hist}>{r.hours.map((v,h)=><div key={h} tabIndex={0} aria-label={hour(h)+' · '+time(v)}>
      <i style={{height:Math.max(v?2:0,v/max*100)+'%'}} data-peak={v===peak}/><span>{hour(h)} · {time(v)}</span></div>)}</div>
    <div className={s.axis}>{['12 AM','6 AM','Noon','6 PM'].map(h=><span key={h}>{h}</span>)}</div>
   </section>
   <section className={s.card}><h2>Guest conversion</h2><strong className={s.rate}>{pct(t.converted,t.guests)}</strong>
    <p>{t.converted} of {t.guests} guest browsers continued into a signed-in game through the same tab.</p>
    <div className={s.track}><i style={{width:t.guests?pct(t.converted,t.guests):'0%'}}/></div></section>
  </div>
  <section className={s.card}><h2>Daily activity</h2><p>Choose a date for its player list. A player who signs in after guest play appears in both groups.</p>
  <div className={s.scroll}><table><thead><tr>{['Date','Guests','Signed in','Sessions','Avg. play','Total play'].map(x=><th key={x}>{x}</th>)}</tr></thead>
   <tbody>{[...r.daily].reverse().map(d=><tr key={d.day}><td><a href={link(d.day)}>{short(d.day)} ↗</a></td><td>{d.guests}</td><td>{d.accounts}</td><td>{d.sessions}</td><td>{time(d.avg)}</td><td>{time(d.ms)}</td></tr>)}</tbody></table></div>
  </section>
  <Players rows={r.people.map(p=>({...p,play:time(p.ms),last:new Date(p.last).toLocaleString('en-US',{timeZone:'America/Los_Angeles',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}))}/>
  <div className={s.two}>
   <Ranking title="Most visited studios" rows={r.studios} unit="Studio entries"/>
   <Ranking title="Battle opponents" rows={r.opponents} unit="Rounds started per player, including rematches"/>
  </div>
  <section className={s.card}><h2>Lesson progress</h2><p>Completion includes rounds below the passing score. Pass rate uses finished rounds.</p>
   <div className={s.scroll}><table><thead><tr>{['Level','Studio','Starts','Finished','Completion','Passed','Pass rate'].map(x=><th key={x}>{x}</th>)}</tr></thead>
    <tbody>{r.levels.map(l=><tr key={l.level}><td>{l.level}</td><td>{l.studio}</td><td>{l.attempts}</td><td>{l.finished}</td><td>{pct(l.finished,l.attempts)}</td><td>{l.passes}</td><td>{pct(l.passes,l.finished)}</td></tr>)}</tbody></table></div>
  </section>
  <div className={s.two}>
   <section className={s.card}><h2>Coin shop purchases</h2><p>{r.shops.map(x=>x.name+' · '+x.visits+' visits').join('　')}</p>
   <div className={s.scroll}><table><thead><tr><th>Item</th><th>Sold</th><th>Coins</th></tr></thead>
    <tbody>{r.items.map(x=><tr key={x.name}><td>{x.name}</td><td>{x.quantity}</td><td>{x.spent}</td></tr>)}</tbody></table></div></section>
   <section className={s.card}><h2>Player retention</h2><p>First observed in the last 60 days · All players</p>
    {r.retention.map(x=><div className={s.rank} key={x.offset}><span>Day {x.offset} · {x.returned} of {x.eligible} returned</span><strong>{pct(x.returned,x.eligible)}</strong>
     <div><i style={{width:x.eligible?pct(x.returned,x.eligible):'0%'}}/></div></div>)}
    <p>Only players with a full return day are eligible. A dash means no eligible players yet.</p></section>
  </div>
  <p>Guests are estimated by browser. Signed-in dancers are counted per account. Active play excludes hidden tabs and pauses after two minutes without input. Times update about every 30 seconds. Dates before tracking began have no recorded play.</p>
 </div>
}

export default async function GroovePage({searchParams}:{searchParams:Promise<{days?:string;end?:string}>}){
 let data
 try{data=await loadGrooveReport(await searchParams)}
 catch(e){
  const status=e instanceof OwnerDashboardError?e.status:503
  return <main className="mx-auto max-w-xl px-6 py-24"><h1 className="mb-6 text-3xl">Groove District Analytics</h1>
  {status===401||status===403?<><p className="mb-5">Sign in with your verified owner account to see this report.</p><GoogleLogin returnTo="/admin/groove"/></>:<p>Analytics unavailable. <a href="/admin/groove">Retry</a></p>}</main>
 }
 return <div className={base.shell}><OwnerSidebar groove preview={data.preview}/><main className={base.main}><Report {...data}/></main></div>
}
