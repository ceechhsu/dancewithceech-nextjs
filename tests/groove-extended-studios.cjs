const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {randomUUID}=require('node:crypto')
const ts=require('typescript')
const {PGlite}=require('@electric-sql/pglite')
const load=(name,mocks={})=>{
 const {outputText}=ts.transpileModule(fs.readFileSync('src/lib/'+name+'.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 })
 const out={}
 new Function('exports','require',outputText)(out,name=>mocks[name]||require(name))
 return out
}
const scoring=load('groove-score')
const {careerRequest}=load('groove-career',{'@/lib/groove-score':scoring})
const {valid,empty}=load('district')
const tracks=require('../district/studio-cuts.json')
const bpms=tracks.map(t=>t.bpm)
const hands=import('data:text/javascript;base64,'+fs.readFileSync('district/hands.js').toString('base64'))
const city=fs.readFileSync('district/city.js','utf8')
const {judgeTap,roundScore}=Function(city.slice(city.indexOf('function judgeTap('),city.indexOf('function reviewRows('))+';return {judgeTap,roundScore}')()

test('Each two-hand studio accepts only the selected cut at its recorded tempo and falls back per missing level',async()=>{
 const {lessons}=await hands
 const full=[28,25,27,26,32,29,30,31,36,33,34,35].map(level=>{
  const studio=['toprock','tutting','partymachine'][Math.floor((level-25)/4)]
  return {level,slug:'instrumental-'+studio+'-'+level,bpm:90.137+level}
 })
 for(const cuts of [[],full.slice(0,3),full.slice(4),full.slice(0,10),full]){
  for(const {level,counts,track} of lessons){
   const t=tracks[track-1]
   const shared={slug:t.slug+(t.bars===4?'-8':''),bpm:t.bpm}
   const custom=cuts.find(c=>c.level===level)
   const {slug,bpm}=custom??shared
   const chart={action:'begin',kind:'lesson',opponent:0,level:level-1,mask:counts,bars:8,slug,bpm,seed:null,target:null}
   const begin=(changes={},preview=true)=>careerRequest({...chart,...changes},'player','device',false,bpms,
    async(who,op,payload)=>{
     assert.equal(op,'begin')
     assert.equal(payload.durationMs,Math.floor(32*60000/bpm))
     assert.equal(payload.slug,slug)
     return {}
    },preview,cuts)
   assert.ok((await begin()).ticket)
   assert.equal(await begin({},false),400)
   assert.equal(await begin({bpm:bpm+.01}),400)
   if(custom)assert.equal(await begin(shared),400)
   const other=full.find(c=>c.slug!==slug)
   assert.equal(await begin({slug:other.slug,bpm:other.bpm}),400)
   if(level===26&&!custom)assert.equal(await begin({slug:full[3].slug,bpm:full[3].bpm}),400)
  }
 }
})

test('The server matches all twelve two-hand charts including chords, misses and rest penalties',async()=>{
 const {lessons,makeLanes,recordTap,scoredPoints}=await hands
 assert.equal(lessons.length,12)
 for(const {level,counts,track} of lessons){
  const i=level-1
  assert.deepEqual(scoring.handChart(i,true),{counts,track})
  const perfect=Object.fromEntries(makeLanes(counts).map(l=>[l.hand,l.times]))
  assert.equal(scoring.studioScore(i,perfect),null)
  assert.equal(scoring.studioScore(i,perfect,true),100)
  for(const offsets of [[.1,-.1,.4,-.4,.0999999],[.13,.07,.01,-.21,.14],[0]]){
   const lanes=makeLanes(counts)
   for(const lane of lanes){
    const events=lane.times.filter((_,n)=>n%11).map((t,n)=>t+offsets[n%offsets.length])
    events.push(.5,.5,1.5,2,3.5,5,28,31.5)
    for(const tap of events.sort((a,b)=>a-b))recordTap(lane,tap,judgeTap)
   }
   const actual={L:lanes[0].taps,R:lanes[1].taps}
   assert.equal(scoring.studioScore(i,actual,true),roundScore(lanes.flatMap(scoredPoints)).score)
  }
 }
 for(const input of [null,[],{},[1,2],{L:[]},{L:[],R:[],S:[]},{L:[0,0],R:[]},{L:['1'],R:[]},{L:[NaN],R:[]},{L:[1,0],R:[]},{L:[],R:[32]}]){
  assert.equal(scoring.studioScore(24,input,true),null)
 }
 assert.equal(scoring.studioScore(36,{L:[],R:[]},true),null)
})

test('New moves require all four levels. Legacy validators still recognize the original 24.',()=>{
 const allowed=state=>valid(state,[],[],0,empty,false,true)
 for(let n=24;n<=36;n++){
  const passes=Array.from({length:n},(_,i)=>i)
  const progress={...empty,passes,stars:passes}
  assert.equal(allowed(progress),true)
  assert.equal(valid(progress),n===24)
  for(let d=9;d<=11;d++){
   const equipped={...progress,style:{...progress.style,dance:d}}
   assert.equal(allowed(equipped),n>=4*(d-2))
   assert.equal(valid(equipped),false)
  }
 }
 assert.equal(allowed({...empty,passes:Array.from({length:24},(_,i)=>i).concat([25])}),false)
})

test('Extended studio visits and attempts appear together in the owner report',()=>{
 const {grooveReport}=load('owner-dashboard/groove')
 const day='2026-12-01',started=day+'T16:00:00Z'
 const row={person:'guest',visit:'game',guest:true,label:null,active_ms:1000,started,updated:started}
 const report=counters=>grooveReport([{...row,counters}],day,day,1)
 assert.equal(report({studio5:1}).levels.length,24)
 const extended=report({studio6:1,studio7:2,studio8:3,start35:2,pass35:1,fail35:1})
 assert.deepEqual(extended.studios.slice(0,3).map(s=>s.name),['Party Machine','Tutting','Top Rock'])
 assert.deepEqual(extended.levels[35],{level:36,studio:'Party Machine',attempts:2,passes:1,finished:2})
})

test('The extended roster preserves boards and gives signed-in and guest dancers one career credit per two-hand run',async()=>{
 const db=new PGlite()
 try{
  await db.exec('create role service_role bypassrls;create role anon;create role authenticated;')
  for(const file of fs.readdirSync('supabase/migrations').filter(f=>/_groove_|_guest_full.sql|_daily_odds.sql/.test(f)&&f.endsWith('.sql')).sort()){
   await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'))
  }
  await db.exec(fs.readFileSync('tests/groove-level-top.sql','utf8'))
  const {lessons,makeLanes}=await hands
  await db.exec('set role service_role')
  for(const guest of [false,true]){
   const id=(guest?'guest:':'')+'1'.repeat(64),device='2'.repeat(64),visitor=guest?randomUUID():undefined
   if(!guest)await db.query("select groove_device($1,$2,'open','{}')",[id,device])
   const send=(action,fields,preview=true)=>careerRequest({action,...fields,visitor},id,device,guest,bpms,async(who,op,payload)=>{
    const {rows}=await db.query('select groove_career($1,$2,$3,$4) as result',[who,device,op,payload])
    return rows[0].result
   },preview)
   let xp=0
   for(const {level,counts,track} of lessons){
    const {slug,bpm,bars}=tracks[track-1]
    const chart={kind:'lesson',opponent:0,level:level-1,mask:counts,bars:8,slug:slug+(bars<8?'-8':''),bpm,seed:null,target:null}
    const taps=Object.fromEntries(makeLanes(counts).map(l=>[l.hand,l.times]))
    assert.equal(await send('begin',chart,false),400)
    for(const changes of [{mask:'11111111'},{slug:'wrong'},{bpm:bpm+1},{bars:4}]){
     assert.equal(await send('begin',{...chart,...changes}),400)
    }
    const {ticket}=await send('begin',chart)
    assert.ok(ticket)
    assert.equal(await send('finish',{ticket,taps}),409)
    await db.exec("update groove_career_runs set started=clock_timestamp()-interval '60 seconds'")
    assert.equal(await send('finish',{ticket,taps:[0,1]}),400)
    const result=await send('finish',{ticket,taps,share:true})
    xp+=20
    assert.equal(result.xp,xp)
    assert.ok(result.ghosts.every(g=>g.house))
    assert.equal(await send('finish',{ticket,taps}),409)
   }
  }
 }finally{await db.close()}
})
