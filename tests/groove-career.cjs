const test=require('node:test')
const fs=require('node:fs')
const crypto=require('node:crypto')
const assert=require('node:assert/strict')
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
const tracks=require('../district/studio-cuts.json')
const bpms=tracks.map(t=>t.bpm)
const alice='1'.repeat(64),bob='2'.repeat(64),phone='3'.repeat(64),tablet='4'.repeat(64)
const nova={kind:'battle',opponent:1,level:0,mask:scoring.patterns[0][0],bars:4,bpm:bpms[1],slug:tracks[1].slug,target:80,seed:null}
const hits=round=>[...round.mask.repeat(round.bars)].flatMap((bit,i)=>bit==='1'?[i/2]:[])
const replay=g=>({kind:'ghost',opponent:3,level:0,ghostId:g.id,mask:g.mask,bars:g.bars,bpm:g.bpm,slug:g.slug,seed:g.seed,target:g.score})

test('One opted-in dancer can leave, a second can challenge the identical take, and the first can withdraw it',async()=>{
 const db=new PGlite()
 try{
  await db.exec('create role service_role bypassrls;create role anon;create role authenticated;')
  for(const file of fs.readdirSync('supabase/migrations').filter(f=>/_groove_|_guest_full.sql|_daily_odds.sql/.test(f)&&f.endsWith('.sql')).sort()){
   await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'))
  }
  await db.exec('set role service_role')
  for(const [who,device,name] of [[alice,phone,'Blue Moon'],[bob,tablet,'Emerald']]){
   await db.query("select groove_device($1,$2,'open','{}')",[who,device])
   await db.query("insert into groove_names(actor,nickname) values ($1,$2)",[who,name])
   await db.query("insert into groove_preview_saves(player_id,revision,state) values ($1,1,$2)",[who,{style:{hair:4,dance:1},stars:[3,4]}])
  }
  const player=(who,device,visitor)=>async(action,extra={})=>{
   return careerRequest({action,visitor,...extra},who,device,!!visitor,bpms,async(actor,op,payload)=>{
    const result=await db.query('select public.groove_career($1,$2,$3,$4) as result',[actor,device,op,payload])
    return result.rows[0].result
   })
  }
  const a=player(alice,phone),b=player(bob,tablet),visitor=crypto.randomUUID(),guest=player('guest:'+bob,tablet,visitor)
  const elapsed=()=>db.exec("update groove_career_runs set started=clock_timestamp()-interval '50 seconds'")
  assert.equal((await b('read')).ghosts.length,2)
  assert.equal(await guest('remove'),403)
  assert.equal(await a('balance'),400)
  assert.equal(await a('get'),400)
  const daily=(await a('read')).ghosts.find(g=>g.id==='practice-nova')
  const challenge={...nova,bpm:daily.bpm,mask:daily.mask,slug:daily.slug}
  for(const changed of [{bpm:daily.bpm+1},{target:40},{mask:'10000000'},{slug:'result-100'},{bars:8}]){
   assert.equal(await a('begin',{...challenge,...changed}),400)
  }
  const {ticket}=await a('begin',challenge)
  const taps=hits(challenge).slice(1)
  const take={taps,ticket,score:100,share:true,nickname:'Imposter'}
  assert.equal(await b('finish',take),409)
  assert.equal(await a('finish',take),409)
  await elapsed()
  assert.equal(await a('finish',{...take,taps:[0,0]}),400)
  const first=await a('finish',take)
  assert.equal(first.xp,20)
  assert.equal(first.ghosts[0].own,true)
  assert.equal(await a('finish',take),409)
  await db.query("select groove_device($1,$2,'release','{}')",[alice,phone])
  const challenger=await b('read')
  const g=challenger.ghosts[0]
  assert.equal(g.nickname,'Blue Moon')
  assert.equal(g.own,false)
  assert.deepEqual(g.taps,taps)
  assert.deepEqual(g.outfit,{hair:4,dance:1})
  assert.deepEqual(g.medals,[3,4])
  assert.equal(g.score,94)
  for(const key of [alice,phone,ticket,'Imposter'])assert.ok(!JSON.stringify(challenger).includes(key))
  assert.equal(await b('begin',{...replay(g),target:10}),409)
  const match=await b('begin',replay(g))
  await elapsed()
  const win=await b('finish',{ticket:match.ticket,taps:hits(g)})
  assert.equal(win.xp,20)
  assert.equal(win.ghosts.length,3)
  const practice=(await guest('read')).ghosts.find(g=>g.house)
  const run=await guest('begin',replay(practice))
  await elapsed()
  const progress=await guest('finish',{ticket:run.ticket,taps:hits(practice),share:true})
  assert.equal(progress.ghosts.length,3)
  assert.equal(progress.xp,20)
  const imported=await b('import',{visitor})
  assert.equal(imported.xp,40)
  assert.equal(imported.coins,win.coins)
  assert.equal((await b('import',{visitor})).xp,40)
  await db.query("select groove_device($1,$2,'open','{}')",[alice,phone])
  assert.equal((await a('remove')).ghosts.length,2)
  assert.equal((await b('read')).ghosts.length,2)
  assert.equal(await b('begin',replay(g)),409)
 }finally{await db.close()}
})

test('Career credit accepts all 24 studio charts, both signature battles and seeded multiplayer',async()=>{
 const begin=async chart=>careerRequest({action:'begin',...chart},alice,phone,false,bpms,async(who,op,payload)=>{
  assert.equal(op,'begin')
  assert.equal(payload.durationMs,Math.floor(chart.bars*4*60000/chart.bpm))
  return {ticket:payload.ticket}
 })
 for(const [level,t] of tracks.entries()){
  const {bars,bpm,slug}=t
  assert.ok((await begin({level,kind:'lesson',opponent:0,bars,bpm,slug,seed:null,target:null,mask:scoring.studioCharts[level][1]})).ticket)
  for(const count of [4,8]){
   const seed=368*level+49
   const song=count>bars?slug+'-8':slug
   assert.ok((await begin({...nova,opponent:3,bars:count,bpm,slug:song,mask:scoring.patterns[0][1],target:null,seed})).ticket)
  }
 }
 for(const [opponent,slug,bpm,bars] of [[4,'instrumental-swish-swish-snl',120,4],[5,'instrumental-bye-bye-bye',86.28,8]]){
  assert.ok((await begin({...nova,opponent,slug,bpm,bars,mask:scoring.patterns[opponent===1?0:1][0]})).ticket)
 }
})
test('Reputation is separate from the shop balance and tops out at 100',()=>{
 const source=fs.readFileSync('district/city.js','utf8')
 const rank=Function(source.slice(source.indexOf('const ladder='),source.indexOf('let careerData='))+';return rankFor')()
 assert.equal(rank(0).level,1)
 assert.equal(rank(90).remaining,10)
 assert.equal(rank(500).title,'Street Dancer')
 assert.equal(rank(9890).level,99)
 assert.deepEqual(rank(12000),{level:100,title:'Hall of Famer',remaining:0,progress:100})
})

const extended=['toprock','tutting','partymachine'].flatMap(name=>require('../district/'+name+'-cuts.json'))
for(const [mode,preview,cuts] of [['live',false,extended],['preview',true,extended],['one missing edit',true,extended.slice(1)]]){
test('Daily rivals rotate together without repeating either song across Pacific resets: '+mode,async()=>{
 const pool=preview?[...tracks,...cuts]:tracks
 const period=pool.length%2===0?pool.length/2:pool.length
 const first=Math.floor(21000/period)*period
 const seen=[new Set(),new Set()],deck=new Set()
 const visitor=crypto.randomUUID()
 const street=(g,n)=>({...nova,opponent:n+1,mask:g.mask,bpm:g.bpm,slug:g.slug})
 const recording={...nova,id:'saved',seed:0,score:85,taps:[.01,.49]}
 let previous=[]
 // Start at the shuffle boundary and cross leap day and changes of Pacific offset.
 for(let n=0;n<744;n++){
  const day=new Date((first+n)*86400000).toISOString().slice(0,10)
  const request=(action,chart={},guest=false)=>careerRequest({action,visitor,...chart},guest?bob:alice,guest?tablet:phone,guest,bpms,
   async(_,op,body)=>op==='read'?{day,ghosts:[recording]}:{ticket:body.ticket},preview,guest?[...cuts].reverse():cuts)
  const [saved,...pair]=(await request('read')).ghosts
  assert.deepEqual(saved,recording)
  assert.ok((await request('begin',replay(saved))).ticket)
  assert.deepEqual((await request('read',{},true)).ghosts.slice(1),pair)
  assert.deepEqual(pair.map(g=>g.nickname),['Nova','Rio'])
  assert.notEqual(pair[0].slug,pair[1].slug)
  const extra=[...pair[1].mask].flatMap((bit,i)=>bit!==pair[0].mask[i]?[i]:[])
  assert.equal(extra.length,1)
  assert.equal(extra[0]%2,1)
  for(const [i,g] of pair.entries()){
   assert.equal(g.bars,4)
   assert.equal(hits(g).length,16+i*4)
   assert.equal(g.bpm,pool.find(t=>t.slug===g.slug).bpm)
   assert.equal(g.score,scoring.tapScore(g.mask,4,g.taps))
   assert.ok(g.score>0)
   seen[i].add(g.slug)
   deck.add(g.slug)
   assert.ok(!previous.some(y=>y.slug===g.slug))
   assert.ok((await request('begin',street(g,i))).ticket)
   assert.ok((await request('begin',replay(g),true)).ticket)
   if(n){
    assert.notEqual(previous[i].mask,g.mask)
    assert.equal(await request('begin',street(previous[i],i)),400)
    assert.equal(await request('begin',{...street(g,i),mask:previous[i].mask}),400)
    assert.equal(await request('begin',replay(previous[i])),409)
   }
  }
  if(n%period===period-1){assert.equal(deck.size,pool.length);deck.clear()}
  previous=pair
 }
 assert.deepEqual(seen.map(set=>set.size),[pool.length,pool.length])
})
}

test('daily studio challenge follows the first unpassed level, including two hands, with a playable replay for graduates',async()=>{
 const db=new PGlite()
 const visitor=crypto.randomUUID()
 const all=Array.from({length:36},(_,i)=>i)
 const catalog=JSON.parse(fs.readFileSync('district/city.js','utf8').match(/const catalog=(.*)/)[1])
 const hands=['toprock','tutting','partymachine'].flatMap(name=>require('../district/'+name+'-cuts.json'))
 try{
  await db.exec('create role service_role bypassrls;create role anon;create role authenticated;')
  for(const file of fs.readdirSync('supabase/migrations').filter(f=>/_groove_|_guest_full.sql|_daily_odds.sql/.test(f)&&f.endsWith('.sql')).sort()){
   await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'))
  }
  await db.exec('set role service_role')
  await db.query("select groove_device($1,$2,'open','{}')",[alice,phone])
  await db.query('insert into groove_preview_saves(player_id,revision,state) values ($1,1,$2)',[alice,{passes:all.slice(0,28),stars:[]}])
  function call(guest,progress,action='read',fields={},extended=true){
   return careerRequest({action,visitor,progress,...fields},alice,phone,guest,bpms,async(who,op,payload)=>{
    const res=await db.query('select groove_career($1,$2,$3,$4) as result',[who,phone,op,payload])
    return res.rows[0].result
   },extended,hands)
  }
  for(const i of all){
   const {missions}=await call(true,{passes:all.slice(0,i),stars:[]})
   assert.equal(missions[0].level,i)
   assert.equal(missions[0].min,catalog[i]?.[4]??95)
   assert.equal(missions[0].kind,'lesson')
   assert.equal(missions[0].coins,25)
   assert.ok([1,2,4,5].includes(missions[1].opponent))
   assert.ok(['ghost','perfect'].includes(missions[2].id))
  }
  // Old saves may contain gaps. Never navigate past a locked prerequisite.
  assert.equal((await call(true,{passes:[0,2,3],stars:[]})).missions[0].level,1)
  assert.equal((await call(true,{passes:all,stars:all.filter(i=>i!==30)})).missions[0].level,30)
  assert.ok((await call(true,{passes:all,stars:all},'read',{},false)).missions[0].level<24)
  const graduate=(await call(true,{passes:all,stars:all})).missions[0]
  assert.ok(all.includes(graduate.level))
  assert.deepEqual((await call(true,{passes:all,stars:all})).missions[0],graduate)
  // A signed-in player's claim about a different level cannot override the cloud save.
  assert.equal((await call(false,{passes:[],stars:[]})).missions[0].level,28)
  const progress={passes:all.slice(0,24),stars:[]}
  // A perfect replay can complete the perfect-score mission on its own.
  const warmup={level:0,opponent:0,kind:'lesson',bars:4,slug:tracks[0].slug,bpm:bpms[0],mask:scoring.studioCharts[0][1],seed:null,target:null}
  const replay=await call(true,progress,'begin',warmup)
  await db.exec("update groove_career_runs set started=clock_timestamp()-interval '65 seconds'")
  const side=await call(true,progress,'finish',{ticket:replay.ticket,taps:hits(warmup)})
  assert.equal(side.missions[0].done,false)
  assert.equal(side.missions[2].done,side.missions[2].id==='perfect')
  assert.equal(side.coins,side.missions[2].id==='perfect'?75:0)
  const cut=hands.find(c=>c.level===25)
  const {ticket}=await call(true,progress,'begin',{level:24,opponent:0,kind:'lesson',bars:8,slug:cut.slug,bpm:cut.bpm,mask:'LRLR',seed:null,target:null})
  assert.ok(ticket)
  await db.exec("update groove_career_runs set started=clock_timestamp()-interval '65 seconds'")
  const taps={L:all.slice(0,16).map(n=>n*2),R:all.slice(0,16).map(n=>n*2+1)}
  const updated={passes:all.slice(0,25),stars:[24]}
  const done=await call(true,updated,'finish',{ticket,taps})
  assert.equal(done.missions[0].level,24)
  assert.ok(done.missions[0].done)
  assert.equal(done.coins,done.missions[2].id==='perfect'?100:25)
  assert.deepEqual((await call(true,updated)).missions,done.missions)
  assert.equal(await call(true,updated,'finish',{ticket,taps}),409)
 }finally{await db.close()}
})
