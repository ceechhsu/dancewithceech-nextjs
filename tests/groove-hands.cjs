const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const city=fs.readFileSync('district/city.js','utf8')
const code=fs.readFileSync('district/hands.js','utf8')
const load=()=>import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const {judgeTap,roundScore,timingCell}=Function(city.slice(city.indexOf('function judgeTap('),city.indexOf('function advance('))+';return {judgeTap,roundScore,timingCell}')()
const tracks=require('../district/studio-cuts.json')

test('All three two-hand studios use their own eight-bar edits with a one-bar count-in and per-lesson fallback',async()=>{
 const {lessons}=await load()
 const rock=require('../district/toprock-cuts.json')
 const tutting=require('../district/tutting-cuts.json')
 const party=require('../district/partymachine-cuts.json')
 const edits=[...rock,...tutting,...party]
 assert.deepEqual(edits.map(c=>c.level),lessons.map(l=>l.level))
 const cutForBars=Function(city.slice(city.indexOf('function cutForBars('),city.indexOf('async function readEdit('))+';return cutForBars')()
 const resolve=Function('$','instrumentals','cutForBars',city.slice(city.indexOf('const handCuts='),city.indexOf('function studioSession('))+';return handTrack')
 assert.equal(new Set(edits.map(t=>t.level)).size,edits.length)
 for(const cut of edits){
  const studio=['Top Rock','Tutting','Party Machine'][Math.floor((cut.level-25)/4)]
  assert.equal(cut.studio,studio)
  assert.equal(cut.slug,'instrumental-'+studio.toLowerCase().replaceAll(' ','')+'-'+cut.level)
  assert.equal(cut.bars,8)
  assert.ok(Math.abs(cut.cue+240/cut.bpm-cut.first)<.00002)
 }
 for(const pack of [null,rock,tutting,party,edits.slice(0,6),edits.slice(0,10),edits]){
  const trackFor=resolve(id=>id==='handCuts'&&pack?{textContent:JSON.stringify(pack)}:null,tracks,cutForBars)
  for(const lesson of lessons){
   const expected=pack?.find(t=>t.level===lesson.level)??cutForBars(tracks[lesson.track-1],8)
   assert.deepEqual(trackFor(lesson),expected)
  }
 }
})

test('levels 25–28 keep the four approved patterns with eight bars and no offbeats',async()=>{
 const {lessons,makeLanes,recordTap,scoredPoints}=await load()
 assert.deepEqual(lessons.slice(0,4).map(l=>l.counts),['LRLR','LRLB','LLBB','RRBB'])
 for(const [n,l] of lessons.slice(0,4).entries()){
  assert.equal(l.level,n+25)
  assert.equal(tracks[l.track-1].bars,8)
  const lanes=makeLanes(l.counts)
  assert.deepEqual(lanes.map(row=>row.times.length),[[16,16],[24,16],[32,16],[16,32]][n])
  assert.ok(lanes.every(row=>row.times.every(t=>Number.isInteger(t)&&t>=0&&t<32)))
  for(let beat=0;beat<32;beat++){
   const hand=l.counts[beat%4]
   for(const lane of lanes){
    if(hand!==lane.hand&&hand!=='B')continue
    assert.equal(recordTap(lane,beat,judgeTap).value,100)
    assert.equal(recordTap(lane,beat,judgeTap),null)
   }
  }
  assert.equal(roundScore(lanes.flatMap(scoredPoints)).score,100)
  assert.ok(lanes.every(row=>roundScore(scoredPoints(row)).score===100))
 }
})
test('hands can be early, late or missing independently on a chord',async()=>{
 const {makeLanes,recordTap}=await load()
 const [left,right]=makeLanes('LLBB')
 assert.equal(timingCell(recordTap(right,2.22,judgeTap))[2],'late')
 assert.equal(timingCell(recordTap(left,1.89,judgeTap))[2],'Slightly early')
 assert.equal(recordTap(right,3.401,judgeTap),null)
 assert.equal(recordTap(left,3.001,judgeTap).value,100)
 assert.equal(right.hits[1],null)
 assert.equal(timingCell(recordTap(right,6.4,judgeTap))[2],'Very late')
})
test('rest taps count once and pressing both lanes every beat cannot pass',async()=>{
 const {lessons,makeLanes,recordTap,scoredPoints}=await load()
 for(const [i,l] of lessons.slice(0,4).entries()){
  const lanes=makeLanes(l.counts)
  for(const lane of lanes){
   assert.equal(recordTap(lane,-1,judgeTap),null)
   for(let t=0;t<32;t++){
    recordTap(lane,t,judgeTap)
    assert.equal(recordTap(lane,t+.1,judgeTap),null)
   }
   assert.equal(recordTap(lane,32,judgeTap),null)
  }
  assert.equal(roundScore(lanes.flatMap(scoredPoints)).score,[50,63,75,75][i])
 }
})

test('levels 29–32 teach mirrored offbeats in eight bars at native tempo',async()=>{
 const {lessons,barCues,makeLanes,recordTap,scoredPoints}=await load()
 assert.deepEqual(lessons.slice(4,8).map(l=>l.level),[29,30,31,32])
 const cutForBars=Function(city.slice(city.indexOf('function cutForBars('),city.indexOf('async function readEdit('))+';return cutForBars')()
 const advanced=lessons.slice(4,8)
 for(const [i,lesson] of advanced.entries()){
  const cut=cutForBars(tracks[lesson.track-1],8)
  assert.equal(cut.bars,8)
  assert.equal(cut.slug,['instrumental-native-19','instrumental-native-15','instrumental-native-11-8','instrumental-native-24'][i])
  const pulse=i%2?'R':'L',other=i%2?'L':'R'
  const bar=[[0,pulse],[1,pulse],[1.5,other],[2,pulse],[3,'B']]
  if(i>1)bar.push([3.5,other])
  assert.deepEqual(barCues(lesson.counts),bar.map(([time,mark])=>({time,mark})))
  const lanes=makeLanes(lesson.counts)
  for(const lane of lanes){
   const row=lane.hand===pulse?[0,1,2,3]:i<2?[1.5,3]:[1.5,3,3.5]
   const expected=Array.from({length:8},(_,n)=>row.map(t=>n*4+t)).flat()
   assert.deepEqual(lane.times,expected)
   for(const t of expected){
    assert.equal(recordTap(lane,t,judgeTap).value,100)
    assert.equal(recordTap(lane,t,judgeTap),null)
   }
   assert.equal(recordTap(lane,32,judgeTap),null)
   assert.equal(lane.extras.size,0)
  }
  assert.equal(roundScore(lanes.flatMap(scoredPoints)).score,100)
 }
})
test('eighth-note rests, late pickups and a missing thumb are scored separately',async()=>{
 const {lessons,makeLanes,recordTap,scoredPoints}=await load()
 for(const l of lessons.slice(4)){
  const mash=makeLanes(l.counts)
  for(const lane of mash)for(let t=0;t<32;t+=.5)recordTap(lane,t,judgeTap)
  assert.deepEqual(mash.map(lane=>scoredPoints(lane).length),[64,64])
  assert.equal(roundScore(mash.flatMap(scoredPoints)).score,[38,38,44,44,50,50,56,56][l.level-29])
  const quarters=makeLanes(l.counts)
  for(const lane of quarters)for(const t of lane.times)if(t%1===0)recordTap(lane,t,judgeTap)
  assert.ok(roundScore(quarters.flatMap(scoredPoints)).score<95)
 }
 const [left,right]=makeLanes(lessons[6].counts)
 assert.ok(recordTap(left,1.5,judgeTap).extra)
 assert.equal(recordTap(left,1.51,judgeTap),null)
 assert.equal(timingCell(recordTap(right,1.35,judgeTap))[2],'Slightly early')
 assert.equal(recordTap(left,3,judgeTap).value,100)
 assert.equal(recordTap(right,3.49,judgeTap).value,100)
 assert.equal(right.hits[1],null)
 assert.equal(recordTap(right,31.64,judgeTap).label,'Late')
 assert.equal(right.hits.at(-1).delta,.14)
})

test('levels 33–36 alternate eighths and score both hands separately on four',async()=>{
 const {lessons,barCues,makeLanes,recordTap,scoredPoints}=await load()
 const last=lessons.slice(8)
 assert.deepEqual(last.map(l=>l.level),[33,34,35,36])
 const cutForBars=Function(city.slice(city.indexOf('function cutForBars('),city.indexOf('async function readEdit('))+';return cutForBars')()
 for(const [i,l] of last.entries()){
  const cut=cutForBars(tracks[l.track-1],8)
  assert.equal(cut.bars,8)
  assert.equal(cut.slug,'instrumental-native-'+['01','03','10','09'][i]+'-8')
  assert.ok(cut.bpm>=100&&cut.bpm<=110)
  const lead=i%2?'R':'L',other=lead==='L'?'R':'L'
  const chart=[[0,lead],[.5,other],[1,lead],[1.5,other],[2,lead]]
  if(i>=2)chart.push([2.5,other])
  chart.push([3,'B'],[3.5,other])
  assert.deepEqual(barCues(l.counts),chart.map(([time,mark])=>({time,mark})))
  const lanes=makeLanes(l.counts)
  for(const lane of lanes){
   const row=lane.hand===lead?[0,1,2,3]:i<2?[.5,1.5,3,3.5]:[.5,1.5,2.5,3,3.5]
   assert.deepEqual(lane.times,Array.from({length:8},(_,n)=>row.map(t=>n*4+t)).flat())
   for(const t of lane.times)assert.equal(recordTap(lane,t,judgeTap).value,100)
   assert.equal(lane.extras.size,0)
  }
  const total=roundScore(lanes.flatMap(scoredPoints))
  assert.equal(total.score,100)
  assert.equal(total.perfect,i<2?64:72)
 }
})
test('the rest after three becomes a real target in the final mirror pair',async()=>{
 const {lessons,makeLanes,recordTap}=await load()
 for(const l of lessons.slice(8)){
  const lanes=makeLanes(l.counts)
  const response=lanes.find(lane=>lane.hand!==l.counts[0])
  const before=recordTap(response,30.5,judgeTap)
  if(l.level<35)assert.ok(before.extra)
  else assert.equal(before.value,100)
  for(const lane of lanes)assert.equal(recordTap(lane,31,judgeTap).value,100)
  assert.equal(recordTap(response,31.5,judgeTap).value,100)
 }
})

test('street lessons stay in their own studio and the practice picker keeps all twelve',async()=>{
 const {handRoster,lessons}=await load()
 assert.equal(handRoster({}),lessons)
 assert.equal(handRoster({studio:null}),lessons)
 for(const studio of [6,7,8])assert.deepEqual(handRoster({studio}).map(l=>l.level),[1,2,3,4].map(i=>studio*4+i))
 for(const studio of [5,6.5,9])assert.throws(()=>handRoster({studio}),/studio/)
})

test('submitted beats replay every scored hit and rest penalty exactly once, per hand',async()=>{
 const {lessons,makeLanes,recordTap,scoredPoints}=await load()
 for(const {counts} of lessons){
  const attempt=makeLanes(counts),replayed=makeLanes(counts)
  for(const [i,lane] of attempt.entries()){
   // Simultaneous touches, duplicate events, late/early taps and empty beats.
   for(let j=0;j<32*lane.steps;j++){
    const u=j/lane.steps+(i===0?-.0794:.0837)
    const hit=recordTap(lane,u,judgeTap)
    assert.ok(hit)
    assert.equal(recordTap(lane,u,judgeTap),null)
   }
   assert.equal(lane.taps.length,32*lane.steps)
   assert.equal(lane.taps[0],i===0?-.0794:.0837)
   for(const t of lane.taps)recordTap(replayed[i],t,judgeTap)
   assert.deepEqual(scoredPoints(replayed[i]),scoredPoints(lane))
  }
  assert.deepEqual(roundScore(attempt.flatMap(scoredPoints)),roundScore(replayed.flatMap(scoredPoints)))
 }
})
