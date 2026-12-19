import type { EventRow } from '../beatfirst-activity'
import { baseline, launch, end, phaseAt, required } from '../beatfirst-trial'
import { dayOf, daysEnding } from './beatfirst'

export type Observation=EventRow & {recorded_at:string}
const hour=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hourCycle:'h23',hour:'2-digit'})
const empty=()=>({plays:0,completed:0,ms:0})
type Counts=ReturnType<typeof empty>
const blank=()=>({...empty(),players:new Set<string>()})
function summarize(b:ReturnType<typeof blank>) { return {...b,players:b.players.size} }
function cohort(){
  return {first:0,passed1:0,started2:0,passed2:0,signed:0,started3:0,eligible:0,returned:0}
}
function nextDay(day:string) {
  return new Date(Date.parse(day+'T12:00:00Z')+86400000).toISOString().slice(0,10)
}

// Keep all joins on the server. The owner receives aggregates only. Never
// attach a guest session to multiple accounts on a shared device.
export function buildActivity(rows:Observation[],directory:Map<string,string>|null,asOf:string) {
  const linked=new Map<string,string|null>()
  const sessions=new Map<string,Observation[]>()
  const finishes=new Map<string,Observation>()
  const session=(e:Observation)=>e.browser_id+'/'+e.session_id
  const key=(e:Observation)=>session(e)+'/'+e.round_id
  for(const e of rows) {
    if(e.event==='end') { finishes.set(key(e),e); continue }
    const s=session(e)
    if(!sessions.has(s)) sessions.set(s,[])
    sessions.get(s)!.push(e)
    if(e.user_id) linked.set(s,linked.has(s) && linked.get(s)!==e.user_id ? null : e.user_id)
  }
  const daysByPlayer=new Map<string,Set<string>>()
  const browserDays=new Map<string,Set<string>>()
  const seenBrowsers=new Set<string>()
  const names=new Map<string,string>()
  let unknown=0
  const plays=rows.filter(e=>e.event==='start').map(e=>{
    const account=e.user_id || linked.get(session(e)) || null
    const person=account || e.browser_id
    if(account && !names.has(account)) names.set(account,directory?.get(account) || 'Unmatched account '+(++unknown))
    const at=new Date(e.recorded_at).toISOString()
    const day=dayOf(at)
    if(!browserDays.has(e.browser_id)) browserDays.set(e.browser_id,new Set())
    browserDays.get(e.browser_id)!.add(day)
    if(!daysByPlayer.has(person)) daysByPlayer.set(person,new Set())
    daysByPlayer.get(person)!.add(day)
    const finish=finishes.get(key(e))
    const result=finish?.level_id===e.level_id ? finish : undefined
    const score=result?.score ?? null
    return {e,person,account,at,day,hour:Number(hour.format(new Date(at))),
      ms:result?.active_ms??0,completed:Number(score!==null),
      pass:score!==null && score>=required(e.level_id,phaseAt(at)==='trial')}
  }).sort((a,b)=>a.at.localeCompare(b.at))
  const comparison={baseline:cohort(),trial:cohort()}
  const seen=new Set<string>()
  const today=dayOf(asOf)
  for(const p of plays) {
    const {e,person,at,day}=p
    const first=!seen.has(person) && (!!e.user_id || !seenBrowsers.has(e.browser_id))
    seen.add(person)
    seenBrowsers.add(e.browser_id)
    if(!first || e.level_id!==1 || at<baseline || at>=end) continue
    const stats=at<launch?comparison.baseline:comparison.trial
    stats.first++
    const same=sessions.get(session(e))!.filter(r=>Date.parse(r.recorded_at)>=Date.parse(at) &&
      (!r.user_id || r.user_id===person) && Date.parse(r.recorded_at)<Date.parse(at<launch?launch:end))
    function pass(level:number) {
      return same.some(r=>{
        const result=finishes.get(key(r))
        return r.level_id===level && result?.level_id===level && (result.score??-1)>=required(level,at>=launch)
      })
    }
    if(pass(1)) stats.passed1++
    if(same.some(r=>r.level_id===2)) stats.started2++
    if(pass(2)) stats.passed2++
    if(same.some(r=>r.event==='signin')) stats.signed++
    if(same.some(r=>r.level_id===3)) stats.started3++
    if(nextDay(day)<today) {
      stats.eligible++
      if(daysByPlayer.get(person)?.has(nextDay(day)) || (!e.user_id && browserDays.get(e.browser_id)?.has(nextDay(day)))) stats.returned++
    }
  }
  function period(days:string[]) {
    const total=blank()
    const byDay=days.map(blank)
    const levels=Array.from({length:24},blank)
    const types=[blank(),blank()]
    const bins=Array.from({length:days.length===1?24:days.length},()=>[empty(),empty()])
    const accounts=new Map<string,Counts & {days:Set<string>,highest:number}>()
    for(const p of plays) {
      const index=days.indexOf(p.day)
      if(index<0) continue
      const type=p.e.user_id?0:1
      const add=(b:Counts)=>{ b.plays++; b.ms+=p.ms; b.completed+=p.completed }
      add(bins[days.length===1?p.hour:index][type])
      for(const b of [total,byDay[index],levels[p.e.level_id-1],types[type]]) {
        add(b)
        b.players.add(p.person)
      }
      if(p.account) {
        const account=accounts.get(p.account)??{...empty(),days:new Set<string>(),highest:0}
        account.days.add(p.day)
        account.highest=Math.max(account.highest,p.e.level_id)
        add(account)
        accounts.set(p.account,account)
      }
    }
    return {days,total:summarize(total),bins,byDay:byDay.map(summarize),levels:levels.map(summarize),
      types:types.map(summarize),people:Array.from(accounts,([id,b])=>({...b,label:names.get(id)!,days:b.days.size}))}
  }
  return {comparison,phase:phaseAt(asOf),periods:[period([today]),period(daysEnding(asOf,2).slice(0,1)),
    period(daysEnding(asOf,7)),period(daysEnding(asOf,30))]}
}
export type ActivityReport=ReturnType<typeof buildActivity>
