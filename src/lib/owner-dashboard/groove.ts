export type Activity = {
  started:string; updated:string; person:string; visit:string; guest:boolean
  country_code?:string|null; region?:string|null; city?:string|null
  label:string|null; active_ms:number; converted:boolean; counters:Record<string,number>
}

const pacific={timeZone:'America/Los_Angeles'}
const date=new Intl.DateTimeFormat('sv-SE',pacific)
const clock=new Intl.DateTimeFormat('en-US',{...pacific,hour:'2-digit',hourCycle:'h23'})
export const localDay=(iso:string)=>date.format(new Date(iso))
export const shift=(day:string,offset:number)=>new Date(Date.parse(day+'T12:00Z')+offset*86400000).toISOString().slice(0,10)
export const studios=['Two-Step','Roger Rabbit','Running Man','Twirl & Lock','Leo Walk','Skeeter Rabbit → Scooby Doo']
const opponents=['Nova','Rio','Multiplayer','Backpack Kid','Dead Fool']
// Each sale counter retains its price at purchase. Original hat bundles
// stay separate from individually purchased colors in historical reports.
const catalog:[name:string,prices:Record<string,number>][]=[
 ['Sunset tour jacket',{buy0:25}],['Electric violet suit',{buy1:55}],['Lime varsity jacket',{buy2:85}],
 ['Cobalt runners',{buy3:25}],['Solar high-tops',{buy4:60}],['Cherry snapback',{buy5:20}],['Lagoon bucket hat',{buy6:45}],
 ['Felt derby',{buy7:60,buyV2_7:1000}],['Classic top hat',{buy8:75,buyV2_8:1500}],
 ['Tinsley Wingtip Oxford',{buy9:75,buyV2_9:2500,buyV3_9:3900}],['Purple Sprague loafers',{buy10:75,buyV2_10:5000}],
 ['Harbor denim jeans',{buyV2_11:45}],['Varsity shorts',{buyV2_12:60}],
 ['Olive cargo pants',{buyV2_13:120}],['Violet track pants',{buyV2_14:160}],
 ['Felt derby · Black',{buyV2_15:1000}],['Felt derby · White',{buyV2_16:1100}],
 ['Felt derby · Brown',{buyV2_17:1200}],['Felt derby · Purple',{buyV2_18:1300}],
 ['Classic top hat · Black',{buyV2_19:1500}],['Classic top hat · White',{buyV2_20:1600}],
 ['Classic top hat · Brown',{buyV2_21:1700}],['Classic top hat · Purple',{buyV2_22:2000}],
 ['Classic top hat · Blue',{buyV2_23:1900}]
]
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

// Compute distinct counts before sending the report to the owner. A trip across
// cities counts once in each city but still only once at the country level.
export type Place = {code:string; region:string; city:string}
type PlayerPlace = Place & {updated:string; nickname:string}
const locationTotals = () => ({ guests:new Set<string>(), accounts:new Set<string>(), guestMs:0, accountMs:0 })
function addLocation(bin:ReturnType<typeof locationTotals>,r:Activity) {
  if(r.guest) {
    bin.guests.add(r.person)
    bin.guestMs+=r.active_ms
  } else {
    bin.accounts.add(r.person)
    bin.accountMs+=r.active_ms
  }
}
function summarizeLocation(bin:ReturnType<typeof locationTotals>){
  return {guests:bin.guests.size,accounts:bin.accounts.size,guestMs:bin.guestMs,accountMs:bin.accountMs}
}
function geographyReport(days:string[],today:string){
  const first=days[0],previous=shift(first,-days.length)
  const canCompare=previous>=shift(today,-59)
  const group=(place:Place)=>({place,current:locationTotals(),prior:locationTotals(),
    daily:new Map<string,ReturnType<typeof locationTotals>>()})
  const groups=new Map<string,ReturnType<typeof group>>()
  const everywhere={code:'',region:'',city:''}
  const world=group(everywhere)
  groups.set('',world)

  function record(r:Activity,day:string){
    if(day<previous||day>days[days.length-1]||!r.country_code)return
    const code=r.country_code,region=r.region||'',city=r.city||''
    const places=[everywhere,{code,region:'',city:''}]
    if(region)places.push({code,region,city:''})
    if(city)places.push({code,region,city})
    for(const place of places){
      const key=place.code?JSON.stringify(place):''
      const area=groups.get(key)??group(place)
      groups.set(key,area)
      if(day<first){addLocation(area.prior,r);continue}
      addLocation(area.current,r)
      const bin=area.daily.get(day)??locationTotals()
      addLocation(bin,r)
      area.daily.set(day,bin)
    }
  }
  function report(){
    // Missing historic location coverage should never look like growth from zero.
    const compare=canCompare&&(world.prior.guests.size+world.prior.accounts.size)>0
    return Array.from(groups.values()).filter(g=>g===world||g.daily.size).map(g=>({
      ...g.place,...summarizeLocation(g.current),
      previous:compare?summarizeLocation(g.prior):null,
      series:days.map(day=>{
        const d=g.daily.get(day)
        return [d?.guests.size??0,d?.accounts.size??0] as const
      })
    }))
  }
  return {record,report}
}

export function grooveReport(rows:Activity[],today:string,end:string,length:number) {
 const first=shift(end,1-length)
 const days=Array.from({length},(_,i)=>shift(first,i))
 const geography=geographyReport(days,today)
 const daily=new Map(days.map(day=>[day,tally()]))
 const hours=Array.from({length:24},()=>0),all=tally()
 const counters:Record<string,number>={}
 const presence=new Map<string,Set<string>>()
 const players=new Map<string,{label:string;guest:boolean;ms:number;visits:Set<string>;lessons:number;battles:number;last:string;places:Map<string,PlayerPlace>}>()
 for(const r of rows) {
   const day=localDay(r.started)
   if(!presence.has(r.person))presence.set(r.person,new Set())
   presence.get(r.person)!.add(day)
   geography.record(r,day)
   const bin=daily.get(day)
   if(!bin)continue
   count(all,r);count(bin,r)
   hours[Number(clock.format(new Date(r.started)))]+=r.active_ms
   const p=players.get(r.person)??{label:'',guest:r.guest,ms:0,visits:new Set<string>(),lessons:0,battles:0,last:'',places:new Map<string,PlayerPlace>()}
   // A guest browser can start several dancers. Keep each observed nickname
   // paired with its own location, even if the name or location was unavailable.
   if(r.guest||r.country_code){
     const place={code:r.country_code||'',region:r.country_code&&r.region||'',city:r.country_code&&r.city||'',
       nickname:r.guest?r.label||'Guest':''}
     const key=JSON.stringify(place)
     if(r.updated>=(p.places.get(key)?.updated??''))p.places.set(key,{...place,updated:r.updated})
   }
   if(r.updated>=p.last){
     p.last=r.updated
     if(!r.guest&&r.label)p.label=r.label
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
 const people=Array.from(players,([key,p])=>{
   const suffix=' · '+key.slice(-6).toUpperCase()
   const places=[...p.places.values()].sort((a,b)=>b.updated.localeCompare(a.updated))
     .map(({code,region,city,nickname})=>({code,region,city,guestLabel:nickname?nickname+suffix:null}))
   return {...p,label:places[0]?.guestLabel||p.label||'Dancer'+suffix,places,visits:p.visits.size}
 }).sort((a,b)=>b.ms-a.ms)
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
 // Only extend reports containing activity from the new studios.
 const extended=Object.keys(counters).some(k=>/^(?:studio[6-8]|(?:start|pass|fail)(?:2[4-9]|3[0-5]))$/.test(k))
 const activeStudios=extended?[...studios,'Top Rock','Tutting','Party Machine']:studios
 const levels=Array.from({length:activeStudios.length*4},(_,i)=>({
  level:i+1,studio:activeStudios[Math.floor(i/4)],attempts:amount('start'+i),passes:amount('pass'+i),finished:amount('pass'+i)+amount('fail'+i)
 }))
 const shops=['Above the Belt','Fancy Footwork','Off The Top','Below the Belt'].map((name,i)=>({name,visits:amount('shop'+i)}))
 const items=catalog.map(([name,prices])=>{
   let quantity=0,spent=0
   for(const [key,price] of Object.entries(prices)){
     const sold=amount(key)
     quantity+=sold
     spent+=price*sold
   }
   return {name,quantity,spent}
 }).sort((a,b)=>b.quantity-a.quantity)
 return {days,first,end,today,people,geography:geography.report(),totals:totals(all),daily:days.map(day=>({day,...totals(daily.get(day)!)})),
  hours,retention,levels,shops,items,
  studios:activeStudios.map((name,i)=>({name,visits:amount('studio'+i)})).sort((a,b)=>b.visits-a.visits),
  opponents:opponents.map((name,i)=>({name,visits:amount('battle'+(i+1)),finished:amount('round'+(i+1))})).sort((a,b)=>b.visits-a.visits)}
}
export type GrooveReport=ReturnType<typeof grooveReport>
