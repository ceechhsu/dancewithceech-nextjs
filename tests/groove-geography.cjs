const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),ts=require('typescript')
const load=file=>{
 const out={}
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
 Function('exports',code)(out)
 return out
}
const {grooveReport}=load('src/lib/owner-dashboard/groove.ts')
const {activityMatch,locationName,within}=load('src/app/admin/groove/locations.ts')
const row=(date,extra={})=>({
 person:'account-internal-111111',visit:'session-secret',guest:false,label:'Dancer',active_ms:12000,counters:{},
 started:date+'T08:15:00Z',updated:date+'T08:15:05Z',country_code:'US',region:'CA',city:'Oakland',...extra
})
const guest={person:'guest-internal-234567',guest:true,visit:'secret-guest'}
const day='2026-12-30'
const report=(rows,n=1)=>grooveReport(rows,day,day,n)
test('geography deduplicates browsers and accounts within each location and Pacific day, without personal keys',()=>{
 const r=report([row(day),row(day,{visit:'second'}),row(day,guest),row(day,{...guest,city:'Berkeley',active_ms:14000,updated:day+'T10:00Z'}),
  row(day,{...guest,started:day+'T07:59:30Z',updated:day+'T07:59:55Z'}),row('2026-12-28',{country_code:null})])
 const [world,country,state,oakland,berkeley]=r.geography
 for(const a of [world,country,state]){
   assert.deepEqual([a.guests,a.accounts,a.guestMs,a.accountMs],[1,1,26000,24000])
   assert.deepEqual(a.series,[[1,1]])
   assert.equal(a.previous.guests,1)
   assert.equal(a.previous.accounts,0)
 }
 assert.equal(oakland.guestMs,12000)
 assert.equal(berkeley.accounts,0)
 assert.equal(locationName(r.people.find(p=>p.guest).places[0]),'Berkeley, California, United States')
 assert.doesNotMatch(JSON.stringify(r),/internal|secret|second/)
})
test('historic and partial places stay unknown at missing levels, without dropping overall playtime',()=>{
 const r=report([row(day,{country_code:null}),row(day,{...guest,city:null,region:null})])
 assert.equal(r.geography.length,2)
 assert.equal(r.geography[0].accounts,0)
 assert.equal(r.geography[0].previous,null)
 assert.equal(r.totals.ms,24000)
 assert.equal(locationName(r.people[0].places[0]),'Unknown')
 assert.equal(locationName(r.people[1].places[0]),'United States')
 assert.equal(report([]).geography[0].guests,0)
})
test('cities with the same name stay distinct across states and countries, including missing regions',()=>{
 const places=report([row(day),row(day,{region:'NJ'}),row(day,{region:null}),row(day,{country_code:'CA',region:'ON'})]).geography
 const cities=places.filter(p=>p.city)
 assert.equal(cities.length,4)
 assert.equal(cities.filter(p=>within(p,cities[2])).length,1)
 assert.equal(cities.filter(p=>within(p,places[1])).length,3)
 assert.equal(cities.filter(p=>within(p,places[2])).length,1)
})
test('weekly and monthly comparisons use adjacent equal windows, ignore unrelated activity and retain zero days',()=>{
 for(const [length,prior,first] of [[7,'2026-12-17','2026-12-24'],[30,'2026-11-01','2026-12-01']]){
  const r=report([row('2026-10-31',{...guest}),row(prior),row(first,guest),row(day,guest)],length)
  const a=r.geography[1]
  assert.equal(a.series.length,length)
  assert.deepEqual(a.series[0],[1,0])
  assert.deepEqual(a.series[1],[0,0])
  assert.deepEqual(a.series.at(-1),[1,0])
  assert.equal(a.guests,1)
  assert.deepEqual(a.previous,{guests:0,accounts:1,guestMs:0,accountMs:12000})
 }
})

test('a shared browser shows its latest matching guest name and city together and finds earlier names',()=>{
 const old=row(day,{...guest,label:'Guest0101'})
 const recent=row(day,{...guest,visit:'new-visit',label:'Guest0102',country_code:'CA',region:'BC',city:'Vancouver',updated:day+'T11:00Z'})
 const r=report([recent,old]),[browser]=r.people
 const world=r.geography[0],us=r.geography.find(p=>p.code==='US'&&!p.region)
 assert.equal(r.people.length,1)
 assert.equal(world.guests,1)
 assert.equal(browser.visits,2)
 assert.equal(browser.ms,24000)
 assert.deepEqual(activityMatch(browser,world,''),{label:'Guest0102 · 234567',location:'Vancouver, British Columbia, Canada'})
 const oakland={label:'Guest0101 · 234567',location:'Oakland, California, United States'}
 assert.deepEqual(activityMatch(browser,us,''),oakland)
 assert.deepEqual(activityMatch(browser,world,' guest0101 '),oakland)
 assert.deepEqual(activityMatch(browser,world,'Oakland'),oakland)
 assert.equal(activityMatch(browser,us,'Guest0102'),null)
 assert.doesNotMatch(JSON.stringify(r),/internal|secret|new-visit/)
})
test('a newer guest visit without a name or location never borrows one from another visit',()=>{
 const old=row(day,{...guest,label:'Guest0101'})
 const next={...guest,visit:'new-visit',updated:day+'T11:00Z'}
 for(const [extra,label,location] of [
   [{label:null},'Guest · 234567','Oakland, California, United States'],
   [{label:null,city:'Berkeley'},'Guest · 234567','Berkeley, California, United States'],
   [{label:'Guest0102',country_code:null},'Guest0102 · 234567','Unknown'],
   [{label:null,country_code:null},'Guest · 234567','Unknown']
 ]){
  const r=report([old,row(day,{...next,...extra})]),[browser]=r.people
  const [world,us]=r.geography
  assert.equal(browser.label,label)
  assert.deepEqual(activityMatch(browser,world,''),{label,location})
  assert.equal(activityMatch(browser,world,'Guest0101').location,'Oakland, California, United States')
  if(location==='Unknown'){
   assert.equal(activityMatch(browser,us,'').label,'Guest0101 · 234567')
   assert.equal(world.guestMs,12000)
  }
 }
})
test('signed-in names stay account-based and unlocated players stay searchable',()=>{
 const r=report([row(day),row(day,{label:'Renamed',updated:day+'T11:00Z',country_code:null}),
   row(day,{person:'unlocated',label:'No location',country_code:null})])
 const [world,us]=r.geography,[signed,unknown]=r.people
 assert.equal(activityMatch(signed,us,'').label,'Renamed')
 assert.deepEqual(activityMatch(unknown,world,'no location'),{label:'No location',location:'Unknown'})
 assert.equal(activityMatch(unknown,us,''),null)
})
