export type Activity = {
  started:string; updated:string; person:string; visit:string; guest:boolean
  label:string|null; active_ms:number; converted:boolean; counters:Record<string,number>
}

const pacific={timeZone:'America/Los_Angeles'}
const date=new Intl.DateTimeFormat('sv-SE',pacific)
const clock=new Intl.DateTimeFormat('en-US',{...pacific,hour:'2-digit',hourCycle:'h23'})
export const localDay=(iso:string)=>date.format(new Date(iso))
export const shift=(day:string,offset:number)=>new Date(Date.parse(day+'T12:00Z')+offset*86400000).toISOString().slice(0,10)
export const studios=['Two-Step','Roger Rabbit','Running Man','Twirl & Lock','Leo Walk','Skeeter Rabbit → Scooby Doo']
const opponents=['Nova','Rio','Multiplayer','Backpack Kid','Dead Fool']
const catalog=[
 ['Sunset tour jacket',25],['Electric violet suit',55],['Lime varsity jacket',85],
 ['Cobalt runners',25],['Solar high-tops',60],['Cherry snapback',20],['Lagoon bucket hat',45]
] as const
const tally=()=>({guests:new Set<string>(),accounts:new Set<string>(),converted:new Set<string>(),sessions:new Set<string>(),ms:0})
function count(bin:ReturnType<typeof tally>,r:Activity) {
  bin[r.guest?'guests':'accounts'].add(r.person)
  if(r.guest&&r.converted)bin.converted.add(r.person)
  bin.sessions.add(r.visit)
  bin.ms+=r.active_ms
}
function totals(bin:ReturnType<typeof tally>) {
 const guests=bin.guests.size,accounts=bin.accounts.size
 return {guests,accounts,converted:bin.converted.size,sessions:bin.sessions.size,ms:bin.ms,avg:bin.ms/(guests+accounts||1)}
}

export function grooveReport(rows:Activity[],today:string,end:string,length:number) {
 const first=shift(end,1-length)
 const days=Array.from({length},(_,i)=>shift(first,i))
 const daily=new Map(days.map(day=>[day,tally()]))
 const hours=Array.from({length:24},()=>0),all=tally()
 const counters:Record<string,number>={}
 const presence=new Map<string,Set<string>>()
 const players=new Map<string,{label:string;guest:boolean;ms:number;visits:Set<string>;lessons:number;battles:number;last:string}>()
 for(const r of rows) {
   const day=localDay(r.started)
   if(!presence.has(r.person))presence.set(r.person,new Set())
   presence.get(r.person)!.add(day)
   const bin=daily.get(day)
   if(!bin)continue
   count(all,r);count(bin,r)
   hours[Number(clock.format(new Date(r.started)))]+=r.active_ms
   const p=players.get(r.person)??{label:'',guest:r.guest,ms:0,visits:new Set<string>(),lessons:0,battles:0,last:''}
   if(r.updated>=p.last){
     p.last=r.updated
     if(r.label)p.label=r.label
   }
   p.ms+=r.active_ms
   p.visits.add(r.visit)
   for(const [k,n] of Object.entries(r.counters)){
     counters[k]=(counters[k]??0)+n
     if(k.startsWith('start'))p.lessons+=n
     if(k.startsWith('battle'))p.battles+=n
   }
   players.set(r.person,p)
 }
 const people=Array.from(players,([key,p])=>({
   ...p,label:p.guest?(p.label||'Guest')+' · '+key.slice(-6).toUpperCase():p.label||'Dancer · '+key.slice(-6).toUpperCase(),
   visits:p.visits.size
 })).sort((a,b)=>b.ms-a.ms)
 // Only use cohorts with a full opportunity to return. The current day is incomplete.
 const retention=[1,7,30].map(offset=>{
   let eligible=0,returned=0
   for(const seen of presence.values()){
     const debut=[...seen].sort()[0]
     const target=shift(debut,offset)
     if(debut<shift(today,-59)||target>=today)continue
     eligible++
     if(seen.has(target))returned++
   }
   return {offset,eligible,returned}
 })
 const amount=(key:string)=>counters[key]||0
 const levels=Array.from({length:24},(_,i)=>({
  level:i+1,studio:studios[Math.floor(i/4)],attempts:amount('start'+i),passes:amount('pass'+i),finished:amount('pass'+i)+amount('fail'+i)
 }))
 const shops=['Streetwear','Sneakers','Hats'].map((name,i)=>({name,visits:amount('shop'+i)}))
 const items=catalog.map(([name,price],i)=>({name,quantity:amount('buy'+i),spent:price*amount('buy'+i)})).sort((a,b)=>b.quantity-a.quantity)
 return {days,first,end,today,people,totals:totals(all),daily:days.map(day=>({day,...totals(daily.get(day)!)})),
  hours,retention,levels,shops,items,
  studios:studios.map((name,i)=>({name,visits:amount('studio'+i)})).sort((a,b)=>b.visits-a.visits),
  opponents:opponents.map((name,i)=>({name,visits:amount('battle'+(i+1)),finished:amount('round'+(i+1))})).sort((a,b)=>b.visits-a.visits)}
}
export type GrooveReport=ReturnType<typeof grooveReport>
