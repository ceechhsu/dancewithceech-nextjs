const ts=require('typescript'),fs=require('fs'),assert=require('node:assert/strict')
const load=(path,mocks={})=>{
const src=ts.transpileModule(fs.readFileSync('src/'+path+'.ts','utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
let out={}
new Function('require','exports',src)(key=>mocks[key]||require(key),out)
return out
}
const scoring=load('lib/groove-score')
const {empty,valid,purchaseTotal}=load('lib/district')
const access=load('lib/owner-dashboard/access')
let user=null,files={}
const from=()=>{
 let row,create=false,id,version
 return {eq(k,v){if(k==='revision')version=v;else id=v;return this},select(){return this},insert(v){create=true;id=v.player_id;row=v;return this},update(v){row=v;return this},maybeSingle(){
 if(create&&files[id])return {error:{code:'23505'}}
 if(row&&!create&&files[id]?.revision!==version)return {data:null}
 if(row)files[id]={revision:row.revision,state:row.state}
 return {data:row?{revision:row.revision}:files[id]}
 }}
}
let rpcArgs,dailyCalls=0,missingTable,careerRun,leaderActor
const welcomeCalls=[]
const studioClient=()=>({
 from(name){
  if(name==='groove_studio_top'&&leaderActor){
   return {select(){return this},eq(){return this},order(){return this},limit(){return this},
    async maybeSingle(){
     if(leaderActor==='unavailable')throw Error('Offline')
     return {data:{actor:leaderActor==='self'?rpcArgs.who:'other',score:rpcArgs.points}}
    }}
  }
  if(name!=='groove_duels')return {...from(),limit:()=>({error:name===missingTable})}
  return {select(){return this},eq(){return this},async maybeSingle(){
   return {data:{a:require('crypto').createHash('sha256').update(testKey+tab).digest('hex'),seed:0,round_bars:4,expires:new Date(Date.now()+120000).toISOString()}}
  }}
 },
 async rpc(_,args){rpcArgs=args.args
 if(_==='groove_career'){
  if(args.op==='begin'){careerRun=rpcArgs=args.payload;return {data:true}}
  if(args.op==='get')return {data:careerRun?.ticket===args.payload.ticket?careerRun:null}
  if(args.op==='finish'){
   rpcArgs=args.payload
   careerRun=null
   return {data:{ghosts:[]}}
  }
  return {error:missingTable==='groove_career',data:args.op==='balance'?{coins:0}:null}
 }
 if(_==='groove_studio_board'){
  // The old function returns null for level 36 even though both tables exist.
  if(missingTable==='groove_studio_board'&&args.op==='read'&&args.lvl===35)return {data:null}
  rpcArgs=args
  if(leaderActor&&args.op==='finish')return {data:[{score:args.points,name:'Guest0001',level:args.lvl+1}]}
  return {data:args.op==='start'?true:[]}
 }
 if(_==='groove_welcome'){
  welcomeCalls.push(args)
  assert.match(args.ticket,/^[a-f0-9]{64}$/)
  return {data:{item:'neon',saved:!!args.who}}
 }
 if(_==='groove_welcome_import')return {data:{revision:args.args.revision+1,welcome:{item:'neon',saved:true}}}
 if(_==='groove_welcome_meet'){
  if(args.args.zone==='private')return {data:{peers:[],onlineCount:7}}
  const outfit={...empty.style,hat:15,hair:11}
  return {data:{peers:[{outfit:{...outfit},welcome:'cap'}],duel:{outfit:{...outfit}}}}
 }
 if(_==='groove_daily'){dailyCalls++;return {data:{boxes:[{},{},{}],wear:['cap'],coins:25}}}
 if(args.op==='save'){
 const old=files[args.who]
 if((old?.revision??0)!==args.args.revision)return {data:{stale:true}}
 files[args.who]={state:args.args.state,revision:args.args.revision+1}
 return {data:{revision:args.args.revision+1}}
 }
 return {data:{}}}
})
const tab='11111111-1111-4111-8111-111111111111'
let testKey
const crypto=require('node:crypto')
const app=load('app/groove/[[...file]]/route',{
 '@/lib/groove-geolocation':load('lib/groove-geolocation'),'node:crypto':{...crypto,createHash(...args){
 const hash=crypto.createHash(...args)
 return {update(value){return value==='approved@example.org'?{digest:()=>fs.readFileSync('src/app/groove/[[...file]]/route.ts','utf8').match(/invited=new Set\(\['([a-f0-9]+)'/)[1]}:hash.update(value)}}
}},'@/lib/groove-store':{storeStatus:async()=>({rare:[]}),openCheckout:async()=>null},'@/lib/groove-score':scoring,'@/lib/groove-career':load('lib/groove-career',{'@/lib/groove-score':scoring}),'@/lib/groove-login':load('lib/groove-login'),'@/auth':{auth:async()=>({user})},'@/lib/owner-dashboard/access':access,'@/lib/district':{empty,valid,purchaseTotal},'@/lib/beatfirst-engagement-config':{productionDatabaseHost:'prod.example.org',beatFirstStudioEnabled:()=>true,isBeatFirstStaging:()=>true,beatFirstStagingDatabase:()=>({url:'https://rpqzxwqylxoewhckcknp.supabase.co'})},'@/lib/beatfirst-studio-store':{studioClient,resolveStudioDatabaseConfig:()=>({url:'https://prod.example.org'})}})
const req=(body,file='save',headers={})=>app.GET(new Request('https://example.org/groove/'+file,{method:body?'POST':'GET',headers:{'x-groove-tab':tab,origin:'https://example.org',host:'example.org','content-type':'application/json',...headers},body:JSON.stringify(body)}),{params:{file:[file]}})
const studioTracks=require('./district/studio-cuts.json')
// Exhaust the same choices available to solo and multiplayer battles.
const city=fs.readFileSync('district/city.js','utf8')
const picker=Function(city.slice(city.indexOf('function tempoLabel('),city.indexOf('async function readEdit('))+';return {battleSong,rivalEdit,signatureBattle}')()
assert.equal(studioTracks.length,24) // Keep the multiplayer seed-to-song mapping stable.
const slugs=new Set(studioTracks.map(t=>t.slug))
for(const id of [4,5])slugs.add(picker.signatureBattle(studioTracks,id).slug)
for(const bars of [4,8])for(let n=0;n<24;n++)slugs.add(picker.battleSong(studioTracks,bars,n*368).slug)
assert.equal(slugs.size,38)
const hasPack=[...slugs].every(slug=>fs.existsSync('district/music/'+slug+'.mp3'))
const handStudios=['toprock','tutting','partymachine']
const handManifest=handStudios.flatMap(studio=>require('./district/'+studio+'-cuts.json'))
const handCuts=hasPack?handManifest.filter(c=>fs.statSync('district/music/'+c.slug+'.mp3',{throwIfNoEntry:false})?.size):[]
assert.deepEqual(handManifest.map(c=>c.level),Array.from({length:12},(_,i)=>25+i))
async function checkStudioAssets(prefix){
 const home=await (await req(undefined,prefix+'index.html')).text()
 assert.doesNotMatch(home,/groove-test-shop|private preview/i)
 if(hasPack)assert.match(home,/href="\/groove\/(?:guest\/)?hands\.css"/)
 const scripts=['hands.js','hands.css','streets-wide.webp','town-wide.bin',...handStudios.map(studio=>studio+'.bin')]
 for(const file of scripts){
  const path=prefix+file
  const res=await req(undefined,path)
  assert.equal(res.status,200,path)
  const ext=file.split('.').pop()
  const type={js:'text/javascript',css:'text/css',webp:'image/webp',bin:'application/octet-stream'}[ext]
  assert.equal(res.headers.get('content-type'),type,path)
  if(ext==='bin')assert.equal(res.headers.get('content-encoding'),'gzip',path)
  assert.deepEqual(Buffer.from(await res.arrayBuffer()),fs.readFileSync('district/'+file),path)
  assert.equal((await req({},path)).status,404,path)
 }
}
// The production routes must score the same lesson, at the same tempo, for both kinds of player.
async function checkStudioRounds(prefix,ownerKey){
 const {lessons,makeLanes}=await import('data:text/javascript;base64,'+fs.readFileSync('district/hands.js').toString('base64'))
 const identity=ownerKey?{ownerKey}:{visitor:tab}
 for(let level=0;level<(hasPack?36:24);level++){
  const song=lessons.find(l=>l.level===level+1)
  const bars=level<12?4:8
  const mask=song?song.counts:scoring.studioCharts[level][1]
  const cut=song?handCuts.find(c=>c.level===song.level)??studioTracks[song.track-1]:studioTracks[level]
  const bpm=hasPack?cut.bpm:scoring.studioCharts[level][0]
  const slug=hasPack?cut.slug+(bars>cut.bars?'-8':''):null
  const duration=Math.floor(bars*4*60000/bpm)
  const taps=song?Object.fromEntries(makeLanes(mask).map(l=>[l.hand,l.times])):
   [...mask.repeat(bars)].flatMap((v,i)=>v==='1'?[i/2]:[])
  const rank=fields=>req({ownerKey,level,...fields},prefix+'ranking')
  assert.equal((await rank({action:'read'})).status,200,'read level '+(level+1))
  assert.equal(rpcArgs.lvl,level)
  const start=await rank({action:'start'})
  assert.equal(start.status,200)
  const {attempt}=await start.json()
  assert.equal(rpcArgs.ticket,attempt)
  const finish={action:'finish',attempt,score:0,taps}
  assert.equal((await rank(finish)).status,200)
  assert.equal(rpcArgs.points,100)
  assert.equal(rpcArgs.duration_ms,duration)
  if(song)assert.equal((await rank({...finish,taps:[0,1]})).status,400)
  const chart={...identity,action:'begin',kind:'lesson',level,opponent:0,mask,bars,slug,bpm,seed:null,target:null}
  const api=prefix+'career'
  assert.equal((await req({...chart,bpm:bpm+.01},api)).status,400)
  const begin=await req(chart,api)
  assert.equal(begin.status,200,'career level '+(level+1))
  const {ticket}=await begin.json()
  assert.equal(rpcArgs.durationMs,duration)
  assert.equal(rpcArgs.slug,slug)
  assert.equal((await req({...identity,action:'finish',ticket,taps},api)).status,200)
  assert.equal(rpcArgs.score,100)
  assert.equal(rpcArgs.ticket,ticket)
 }
}
async function checkHandCuts(prefix,expected){
 const home=await (await req(undefined,prefix+'index.html')).text()
 const cuts=home.match(/<script type="application\/json" id="handCuts">([\s\S]*?)<\/script>/)
 if(expected.length){
  assert.deepEqual(JSON.parse(cuts[1]),expected)
  assert.deepEqual(JSON.parse(home.match(/id="studioCuts">([\s\S]*?)<\/script>/)[1]),studioTracks)
 }else assert.equal(cuts,null)
 for(const studio of handStudios){
  assert.equal((await req(undefined,prefix+studio+'-cuts.json')).status,404)
  for(let level=24;level<=37;level++){
   const name='music/instrumental-'+studio+'-'+level+'.mp3'
   const clip=await req(undefined,prefix+name)
   if(!expected.some(c=>'music/'+c.slug+'.mp3'===name)){
    assert.equal(clip.status,404)
    continue
   }
   assert.equal(clip.status,200)
   assert.equal(clip.headers.get('Content-Type'),'audio/mpeg')
   assert.deepEqual(Buffer.from(await clip.arrayBuffer()),fs.readFileSync('district/'+name))
  }
 }
}
;(async()=>{
delete process.env.GROOVE_STUDIO_INSTRUMENTALS
delete process.env.GROOVE_INSTRUMENTALS_PREVIEW
process.env.VERCEL_ENV='production'
delete process.env.GROOVE_BETA_ENABLED
assert.equal((await req()).status,404)
process.env.GROOVE_BETA_ENABLED='1'
delete process.env.GROOVE_HOME_PREVIEW
assert.equal((await req(undefined,'ready')).status,204)
for(const name of ['groove_welcome_gifts','groove_welcome_visitors','groove_studio_runs','groove_studio_top','groove_studio_board','groove_career']){
 missingTable=name
 assert.equal((await req(undefined,'ready')).status,502)
}
missingTable=undefined
assert.match(await (await req(undefined,'guest')).text(),/groove-welcome/)
assert.equal((await req({action:'status'},'welcome',{origin:'https://unrelated.example'})).status,403)
const init=await req({action:'status'},'welcome')
assert.deepEqual(await init.json(),{signed:false})
const receipt=init.headers.get('set-cookie')
assert.match(receipt,/^__Host-groove-intro=[a-f0-9-]{36}; Secure; Path=\/; HttpOnly; SameSite=Lax/)
const guestCookie={cookie:receipt.split(';')[0]}
assert.equal((await req({action:'open'},'welcome')).status,428)
assert.equal((await req({action:'claim'},'guest/welcome',guestCookie)).status,403)
assert.deepEqual(await (await req({action:'open'},'welcome',guestCookie)).json(),{item:'neon',saved:false,signed:false})
assert.deepEqual(await (await req({action:'status'},'guest/welcome',guestCookie)).json(),{item:'neon',saved:false,signed:false})
const meet={cmd:'poll',area:'city',x:0,z:0,yaw:0,tab,appearance:empty}
const oldClient=await (await req(meet,'guest/meet')).json()
const currentClient=await (await req(meet,'guest/meet',{'x-groove-wardrobe':'2'})).json()
for(const player of [oldClient.peers[0],oldClient.duel]){
 const {hat,hair,outfit,shoes}=player.outfit
 assert.deepEqual([hat,hair,outfit,shoes],[1,0,0,0])
}
for(const player of [currentClient.peers[0],currentClient.duel])assert.deepEqual(player.outfit,{...empty.style,hat:15,hair:11})
assert.equal(currentClient.peers[0].welcome,'cap')
async function checkGallery(prefix){
 for(const file of ['lockers.webp','electric-boogaloos.jpg','rock-steady-crew.jpg','elite-force-crew.jpg']){
  const res=await req(undefined,prefix+'hall-preview/'+file)
  assert.equal(res.status,200)
  assert.equal(res.headers.get('Content-Type'),file.endsWith('.webp')?'image/webp':'image/jpeg')
  assert.deepEqual(Buffer.from(await res.arrayBuffer()),fs.readFileSync('district/hall-preview/'+file))
 }
 assert.equal((await req(undefined,prefix+'hall-preview/unknown.jpg')).status,404)
 const script=await (await req(undefined,prefix+'city.js')).text()
 assert.doesNotMatch(script,/Photo pending/)
 assert.match(script,/const hallPhoto=file=>\(guest/)
}
await checkGallery('guest/')
const publicLogin=await (await req(undefined,'index.html')).text()
assert.match(publicLogin,/Play as guest/)
assert.doesNotMatch(publicLogin,/private preview|approved Google/i)
assert.equal((await req(undefined,'guest')).status,200)
assert.doesNotMatch(await (await req(undefined,'guest/city.js')).text(),/private preview/i)
assert.equal((await req()).status,401)
assert.equal((await req({},'name')).status,401)
assert.equal((await req({},'guest/save')).status,404)
assert.equal((await req({},'guest/device')).status,404)
assert.equal((await req({},'guest/name')).status,404)
const ranking={action:'read',level:0}
assert.equal((await req(ranking,'ranking')).status,401)
assert.equal((await req(ranking,'guest/ranking',{origin:'https://unrelated.example'})).status,403)
assert.equal((await req({...ranking,level:36},'guest/ranking')).status,400)
await checkStudioRounds('guest/')
const newDancer={...empty,passes:Array.from({length:36},(_,i)=>i),stars:[24,30,35],style:{...empty.style,dance:11}}
assert.equal((await req({...meet,appearance:newDancer},'guest/meet')).status,200)
assert.equal((await req({...meet,appearance:{...newDancer,passes:newDancer.passes.slice(0,35)}},'guest/meet')).status,400)
assert.equal((await req({...ranking,ownerKey:'fake'},'guest/ranking')).status,403)
assert.deepEqual(await (await req(ranking,'guest/ranking')).json(),[])
const rankedStart=await (await req({...ranking,action:'start'},'guest/ranking')).json()
assert.match(rpcArgs.who,/^guest:/)
assert.equal(rpcArgs.ticket,rankedStart.attempt)
const finishRun={action:'finish',level:0,attempt:rankedStart.attempt,score:100,taps:[0,1,2,3]}
assert.equal((await req(finishRun,'guest/ranking')).status,200)
assert.equal(rpcArgs.points,25)
assert.equal(rpcArgs.duration_ms,Math.floor(16*60000/(hasPack?studioTracks[0].bpm:92)))
assert.equal((await req({...finishRun,taps:[0,0]},'guest/ranking')).status,400)
// Only the top actor gets the crown. Ties, duplicate names and a failed
// optional lookup must not change a posted score or expose an identifier.
for(leaderActor of ['self','other','unavailable']){
 assert.deepEqual(await (await req(finishRun,'guest/ranking')).json(),
  [{name:'Guest0001',level:1,score:25,...(leaderActor==='self'?{firstPlace:true}:{})}])
}
leaderActor=undefined
for(const asset of ['theater.js','theater-scene.js','theater.css','victory.js','victory.css',...['roar','tally','coin','jackpot'].map(key=>'music/victory-'+key+'.mp3')]){
 assert.equal((await req(undefined,'guest/'+asset)).status,200,asset)
}
const beat={visit:tab,visitor:tab,previous:null,bucket:tab,seq:1,ms:30000,counters:{start0:1}}
assert.equal((await req(undefined,'guest/activity.js')).status,200)
assert.equal((await req(beat,'activity')).status,401)
assert.equal((await req(beat,'guest/activity')).status,204)
assert.equal((await req({...beat,counters:{buy0:1}},'guest/activity')).status,400)
// One extended studio count must not invalidate a cumulative activity snapshot.
const allStudios={...beat.counters}
for(let i=0;i<36;i++){
 allStudios['studio'+Math.floor(i/4)]=1
 for(const event of ['start','fail','pass'])allStudios[event+i]=1
}
async function checkAllStudios(){
 assert.equal((await req({...beat,counters:allStudios},'guest/activity')).status,204)
 for(const key of ['studio9','start36','fail36','pass36']){
  assert.equal((await req({...beat,counters:{[key]:1}},'guest/activity')).status,400)
 }
}
await checkAllStudios()
assert.equal((await req({...beat,ms:-1},'guest/activity')).status,400)
assert.equal((await req({...beat,ownerKey:tab},'guest/activity')).status,403)
assert.equal((await req({},'guest/gifts')).status,200)
assert.equal((await req({slot:3,day:'2026-12-24'},'guest/gifts')).status,400)
assert.equal((await req({slot:1,day:'2026-12-24',revision:-1},'guest/gifts')).status,400)
assert.equal((await req({},'gifts')).status,401)
assert.doesNotMatch(await (await req(undefined,'guest')).text(),/groove-test-shop/)
assert.equal((await req({cmd:'poll',area:'city',x:0,z:0,yaw:0,tab,appearance:empty},'guest/meet')).status,200)
delete process.env.GROOVE_BETA_ENABLED
process.env.VERCEL_ENV='preview'
assert.match(await (await req(undefined,'index.html')).text(),/Play as guest/)
assert.match(await (await req(undefined,'guest')).text(),/groove-test-shop/)
await checkGallery('guest/')
assert.match(await (await req(undefined,'guest')).text(),/guest\/city.js/)
const guestCity=await (await req(undefined,'guest/city.js')).text()
assert.ok(guestCity.includes("streetAudio.src='/groove/guest/music/'+area+'.mp3'"))
assert.ok(!guestCity.includes("'/groove/music/'"))
await checkAllStudios()
assert.equal((await req({...meet,appearance:newDancer},'guest/meet')).status,200)
assert.equal((await req({...ranking,level:36},'guest/ranking')).status,400)
await checkHandCuts('guest/',[])
if(hasPack){
 process.env.GROOVE_INSTRUMENTALS_PREVIEW='1'
 await checkHandCuts('guest/',handCuts)
 const listen=await req(undefined,'guest/listen')
 if(fs.existsSync('district/studio-listen.html')){
  assert.equal(listen.status,200)
  assert.doesNotMatch(await listen.text(),/id="handCuts"/)
 }else assert.equal(listen.status,404)
 await checkStudioRounds('guest/')
 delete process.env.GROOVE_INSTRUMENTALS_PREVIEW
 await checkHandCuts('guest/',[])
}
for(const file of ['three.js','streets.webp','facades.webp','music/district.mp3','music/1970.mp3'])assert.equal((await req(undefined,'guest/'+file)).status,200)
for(const file of ['deal.bin','town.bin','ensemble.bin','sprague.bin','derby.bin','tophat.bin','tinsley.bin']){
 const res=await req(undefined,'guest/'+file)
 assert.equal(res.status,200,file)
 assert.equal(res.headers.get('content-type'),'application/octet-stream',file)
 assert.equal(res.headers.get('content-encoding'),'gzip',file)
 assert.deepEqual(Buffer.from(await res.arrayBuffer()),fs.readFileSync('district/'+file),file)
}
assert.equal((await req({},'guest/derby.bin')).status,404)
for(const file of ['save','device','meet','name','../save'])assert.equal((await req(undefined,'guest/'+file)).status,404)
assert.equal((await req({},'guest/city.js')).status,404)
assert.equal((await req({},'checkout')).status,401)
assert.equal((await req({},'guest/checkout')).status,404)
assert.ok(!valid({...empty,style:{...empty.style,outfit:10}}))
assert.ok(valid({...empty,style:{...empty.style,outfit:10}},['zoot']))
assert.ok(!valid({...empty,owned:[0]}))
assert.ok(valid({...empty,points:25,owned:[0],style:{...empty.style,outfit:17}}))
assert.ok(!valid({...empty,points:100,owned:[0,0]}))
assert.ok(!valid({...empty,points:10000,owned:[24]}))
const guestPoll={cmd:'poll',area:'city',x:0,z:0,yaw:0,tab,appearance:empty}
assert.equal((await req(guestPoll,'guest/meet')).status,200)
const chosen={...empty,style:{...empty.style,look:2,face:5,hair:11,hairTone:7,heightInches:84,weightLb:90}}
assert.equal((await req({...guestPoll,appearance:chosen},'guest/meet')).status,200)
assert.deepEqual(rpcArgs.outfit,chosen.style)
assert.equal((await req({...guestPoll,appearance:{...chosen,style:{...chosen.style,face:6}}},'guest/meet')).status,400)
for(const invalid of [{hair:12},{heightInches:59},{weightLb:301}]){
 const appearance={...chosen,style:{...chosen.style,...invalid}}
 assert.equal((await req({...guestPoll,appearance},'guest/meet')).status,400)
}
assert.equal((await req({...guestPoll,ownerKey:'fake'},'guest/meet')).status,400)
assert.equal((await req({...guestPoll,cmd:'save'},'guest/meet')).status,400)
assert.equal((await req(guestPoll,'guest/name')).status,404)
assert.equal((await req()).status,401)
user={email:'other@example.org',googleSub:'test',googleEmailVerified:true}
assert.equal((await req()).status,403)
user.email=process.env.TEST_USER||'approved@example.org'
user.googleEmailVerified=false
assert.equal((await req()).status,403)
user.googleEmailVerified=true
assert.equal((await req()).status,200)
assert.equal(access.ownerAccess({user}),403)
process.env.GROOVE_INSTRUMENTALS_PREVIEW='1'
await checkHandCuts('',handCuts)
delete process.env.GROOVE_INSTRUMENTALS_PREVIEW
// A full preview guest import persists all the new lessons and equipped move.
user.googleSub='two-hand-transfer'
const transferKey=(await (await req()).json()).ownerKey
assert.equal((await req({ownerKey:transferKey,revision:0,state:newDancer})).status,200)
assert.deepEqual((await (await req()).json()).state,newDancer)
// First signed-in save (including guest appearance import) needs no daily clothing grant.
user.googleSub='starter'
const first=await (await req()).json()
assert.deepEqual(first.state,empty)
const callsBeforeStarter=dailyCalls
assert.equal((await req({ownerKey:first.ownerKey,revision:0,state:chosen})).status,200)
assert.equal(dailyCalls,callsBeforeStarter)
assert.deepEqual((await (await req()).json()).state,chosen)
for(const invalid of [{hair:12},{heightInches:85},{weightLb:89}]){
 const state={...chosen,style:{...chosen.style,...invalid}}
 assert.equal((await req({ownerKey:first.ownerKey,revision:1,state})).status,400)
}
assert.equal((await req({ownerKey:first.ownerKey,revision:1,state:{...chosen,style:{...chosen.style,outfit:20}}})).status,400)
assert.equal(dailyCalls,callsBeforeStarter+1)
assert.deepEqual((await (await req()).json()).state,chosen)
user.googleSub='primary'
user.email=access.DASHBOARD_OWNER_EMAIL
assert.deepEqual((await (await req()).json()).state,empty)
const {ownerKey}=await (await req()).json()
assert.equal((await req({ownerKey,revision:0,state:{...empty,passes:[1]}})).status,400)
assert.equal((await req({ownerKey,revision:0,state:{...empty,passes:[0,2]}})).status,400)
const state={...empty,stars:[0],passes:[0],style:{...empty.style,outfit:2}}
assert.equal((await req({ownerKey,revision:0,state})).status,200)
assert.equal((await req({ownerKey,revision:0,state:empty})).status,409)
assert.deepEqual(await (await req()).json(),{revision:1,state,email:user.email,ownerKey,rare:[]})
assert.equal((await req({ownerKey,revision:1,state:{...state,stars:[2]}})).status,400)
user.googleSub='test';user.email=process.env.TEST_USER||'approved@example.org'
assert.deepEqual((await (await req()).json()).state,empty)
assert.equal((await req({ownerKey,revision:0,state})).status,409)
process.env.VERCEL_ENV='production'
delete process.env.GROOVE_BETA_ENABLED
assert.equal((await req()).status,404)
process.env.GROOVE_BETA_ENABLED='1'
user.email='newplayer@example.org'
user.googleEmailVerified=false
assert.equal((await req()).status,403)
user.googleEmailVerified=true
testKey=(await (await req()).json()).ownerKey
assert.ok(testKey)
await checkStudioRounds('',testKey)
assert.equal((await req({...beat,ownerKey:testKey,visitor:null,counters:allStudios},'activity')).status,204)
// A returning beta player keeps the first 24 lessons and can equip all three new moves.
user.googleSub='beta-two-hand-progress'
const betaKey=(await (await req()).json()).ownerKey
for(let revision=0;revision<=3;revision++){
 const n=24+revision*4
 const saved={...newDancer,passes:newDancer.passes.slice(0,n),stars:newDancer.stars.filter(i=>i<n),
  style:{...empty.style,dance:revision?8+revision:6}}
 if(revision<3){
  const locked={...saved,style:{...empty.style,dance:9+revision}}
  assert.equal((await req({ownerKey:betaKey,revision,state:locked})).status,400)
 }
 assert.equal((await req({ownerKey:betaKey,revision,state:saved})).status,200)
 assert.deepEqual((await (await req()).json()).state,saved)
}
const latestSave=(await (await req()).json())
for(const stale of [
 {...latestSave.state,stars:[24,30]},
 {...latestSave.state,passes:newDancer.passes.slice(0,24),stars:[],style:{...empty.style,dance:6}}
]){
 assert.equal((await req({ownerKey:betaKey,revision:latestSave.revision,state:stale})).status,409)
 assert.deepEqual((await (await req()).json()).state,latestSave.state)
}
user.googleSub='test'
const signedBeta=await (await req(undefined,'index.html')).text()
assert.match(signedBeta,/groove-welcome/)
await checkGallery('')
assert.doesNotMatch(signedBeta,/groove-test-shop/)
for(const prefix of ['','guest/']){
 assert.match(await (await req(undefined,prefix+'index.html')).text(),/<meta name="groove-tour">/)
 for(const key of ['welcome','move','gift','studio','avatar','battle','market','cafe','cafe-missions','finish']){
  const clip=await req(undefined,prefix+'music/jazzy-'+key+'.mp3')
  assert.equal(clip.status,200)
  assert.equal(clip.headers.get('Content-Type'),'audio/mpeg')
  assert.ok((await clip.arrayBuffer()).byteLength>10000)
 }
}
// Even with a signed-in browser session the guest route never picks up an account.
const initialCalls=welcomeCalls.length
assert.deepEqual(await (await req({action:'status'},'guest/welcome')).json(),{signed:false})
assert.equal(welcomeCalls.length,initialCalls)
assert.equal((await req({action:'open'},'guest/welcome',{'x-groove-tab':'invalid'})).status,428)
assert.equal((await req({action:'open'},'guest/welcome',{origin:'https://unrelated.example'})).status,403)
assert.equal((await req({action:'claim'},'guest/welcome')).status,403)
const firstDraw=await req({action:'open'},'guest/welcome')
assert.deepEqual(await firstDraw.json(),{item:'neon',saved:false,signed:false})
const drawCookie=firstDraw.headers.get('set-cookie')
assert.match(drawCookie,/^__Host-groove-intro=[a-f0-9-]{36}; Secure; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000$/)
const drawHeader={cookie:drawCookie.split(';')[0]}
const retryDraw=await req({action:'open'},'guest/welcome')
assert.equal(retryDraw.headers.get('set-cookie'),drawCookie)
assert.equal((await req({action:'status'},'guest/welcome',drawHeader)).status,200)
assert.equal((await req({action:'open'},'guest/welcome',drawHeader)).headers.has('set-cookie'),false)
const freshCalls=welcomeCalls.slice(initialCalls)
assert.equal(freshCalls.length,4)
assert.ok(freshCalls.every(c=>c.who===null&&c.ticket===freshCalls[0].ticket))
assert.equal((await req({action:'open'},'guest/welcome',{'x-groove-tab':crypto.randomUUID()})).status,200)
assert.notEqual(welcomeCalls.at(-1).ticket,freshCalls[0].ticket)
const originalSub=user.googleSub
user.googleSub='rookie'
const rookie=(await (await req()).json()).ownerKey
assert.equal((await req({...ranking,ownerKey:'another'},'ranking')).status,403)
assert.equal((await req({...ranking,ownerKey:rookie},'ranking')).status,200)
assert.equal(rpcArgs.who,rookie)
// Solo activities send heartbeats but cannot initiate a social action.
for(const file of ['guest/meet','meet']){
 const body={...guestPoll,area:'private',...(file==='meet'?{ownerKey:rookie,appearance:undefined}:{})}
 const res=await req(body,file)
 assert.equal(res.status,200)
 assert.deepEqual(await res.json(),{peers:[],onlineCount:7})
 for(const cmd of ['invite','wave','accept'])assert.equal((await req({...body,cmd},file)).status,400)
}
const saveTour=(tour,revision=0,extra={})=>req({ownerKey:rookie,revision,state:{...empty,tour,...extra}})
for(const v of [0,-1,1.5,3,100,'2',true,null,{},[]]){
 assert.equal((await saveTour(v)).status,400)
 assert.equal((await req({...guestPoll,appearance:{...empty,tour:v}},'guest/meet')).status,400)
}
for(const tour of [1,2])assert.equal((await req({...guestPoll,appearance:{...empty,tour}},'guest/meet')).status,200)
assert.equal((await saveTour(1)).status,200)
assert.equal((await (await req()).json()).state.tour,1)
assert.equal((await saveTour(2,1)).status,200)
assert.equal((await saveTour(1,2)).status,400)
assert.equal((await saveTour(undefined,2)).status,200) // older tab omits the field
assert.deepEqual((await (await req()).json()).state,{...empty,tour:2})
assert.equal((await saveTour(2,3)).status,200)
const signedImport=await req({ownerKey:rookie,revision:4,state:{...empty,tour:2},importWelcome:true},'save',drawHeader)
assert.equal(signedImport.status,200)
assert.equal(rpcArgs.state.tour,2)
// Daily gift mock supplies 25 more. A second completion cannot cover 160 coins.
assert.equal((await saveTour(2,4,{owned:[14],shopSpent:160})).status,400)
assert.equal((await saveTour(2,4,{owned:[13],shopSpent:120})).status,200)
assert.equal((await (await req()).json()).state.points,0)
user.googleSub=originalSub
for(const prefix of ['','guest/']){
 const home=await (await req(undefined,prefix+'index.html')).text()
 await checkHandCuts(prefix,handCuts)
 await checkStudioAssets(prefix)
 const playlist=home.match(/<script type="application\/json" id="studioCuts">([\s\S]*?)<\/script>/)
 if(hasPack){
  assert.deepEqual(JSON.parse(playlist[1]),studioTracks)
  for(const slug of slugs){
   const clip=await req(undefined,prefix+'music/'+slug+'.mp3')
   assert.equal(clip.status,200)
   assert.equal(clip.headers.get('Content-Type'),'audio/mpeg')
   assert.deepEqual(Buffer.from(await clip.arrayBuffer()),fs.readFileSync('district/music/'+slug+'.mp3'))
  }
 }else assert.equal(playlist,null)
 for(const path of ['listen','studio-listen.html','studio-cuts.json','music/instrumental-25.mp3','music/instrumental-01-500.mp3','music/instrumental-demo.mp3'])assert.equal((await req(undefined,prefix+path)).status,404)
}
process.env.GROOVE_STUDIO_INSTRUMENTALS='0'
assert.doesNotMatch(await (await req(undefined,'guest')).text(),/studioCuts/)
await checkHandCuts('guest/',[])
for(const slug of slugs)assert.equal((await req(undefined,'guest/music/'+slug+'.mp3')).status,404)
delete process.env.GROOVE_STUDIO_INSTRUMENTALS
assert.deepEqual(await (await req({action:'claim'},'welcome',guestCookie)).json(),{item:'neon',saved:true,signed:true})
const importSave={ownerKey:testKey,revision:0,state:empty,importWelcome:true}
assert.equal((await req(importSave)).status,409)
assert.deepEqual(await (await req(importSave,'save',guestCookie)).json(),{revision:1,welcome:{item:'neon',saved:true}})
assert.equal((await req({...beat,visitor:null,ownerKey:testKey},'activity')).status,204)
assert.equal((await req({...beat,visitor:null,ownerKey:'different'},'activity')).status,403)
assert.equal((await req({ownerKey:testKey},'gifts')).status,200)
assert.equal((await req({ownerKey:testKey},'checkout')).status,404)
assert.equal((await req({ownerKey:testKey,revision:0,state:{...empty,owned:[0],style:{...empty.style,hat:6}}})).status,200)
// Existing customers keep their historic debit even when adding new items.
const vintage={...empty,points:75,owned:[10],style:{...empty.style,shoes:7}}
files[testKey]={revision:2,state:vintage}
const saveShop=(revision,state)=>req({ownerKey:testKey,revision,state})
assert.equal((await saveShop(2,vintage)).status,200)
assert.equal(files[testKey].state.shopSpent,75)
// Stale clients must reload before buying a retired all-color bundle.
for(const bundle of [7,8]){
 const stale={...vintage,owned:[10,bundle],points:1575}
 assert.equal((await saveShop(3,stale)).status,409)
 assert.equal((await saveShop(3,{...stale,shopSpent:bundle===7?1075:1575})).status,409)
}
const combined={...vintage,owned:[10,15],points:1075,style:{...vintage.style,hat:7}}
assert.equal((await saveShop(3,{...combined,shopSpent:135})).status,400)
assert.equal((await saveShop(3,{...combined,shopSpent:1075})).status,200)
assert.equal((await saveShop(4,{...combined,shopSpent:1075,points:1045})).status,400)
assert.equal((await saveShop(4,{...combined,shopSpent:1075})).status,200)
assert.equal((await saveShop(5,empty)).status,400)
assert.equal((await req({...beat,visitor:null,ownerKey:testKey,counters:{buyV2_10:1}},'activity')).status,204)
assert.equal((await req({...beat,counters:{shop3:1}},'guest/activity')).status,204)
assert.equal((await req({...beat,counters:{shop4:1}},'guest/activity')).status,400)
for(let i=11;i<=14;i++){
 const counters={shop3:1,['buyV2_'+i]:1}
 assert.equal((await req({...beat,visitor:null,ownerKey:testKey,counters},'activity')).status,204)
 assert.equal((await req({...beat,counters},'guest/activity')).status,400)
 const style={...combined.style,bottom:i-10}
 const price=[45,60,120,160][i-11]
 const after={...combined,style,points:1075+price,shopSpent:1075+price,owned:[10,15,i]}
 files[testKey]={revision:5,state:{...combined,shopSpent:1075}}
 assert.equal((await saveShop(5,{...after,points:1075})).status,400)
 assert.equal((await saveShop(5,after)).status,200)
 assert.equal(files[testKey].state.style.bottom,i-10)
 assert.equal(files[testKey].state.style.shoes,7)
}
for(const [offset,price] of [1000,1100,1200,1300,1500,1600,1700,2000,1900].entries()){
 const id=15+offset,hat=7+offset
 const counters={shop2:1,['buyV2_'+id]:1}
 assert.equal((await req({...beat,visitor:null,ownerKey:testKey,counters},'activity')).status,204)
 assert.equal((await req({...beat,counters},'guest/activity')).status,400)
 files[testKey]={revision:1,state:empty}
 const style={...empty.style,hat}
 const purchase={...empty,points:price,style,owned:[id],shopSpent:price}
 assert.equal((await saveShop(1,{...purchase,points:price-30})).status,400) // daily gift adds 25
 assert.equal((await saveShop(1,{...purchase,shopSpent:price-5})).status,400)
 assert.equal((await saveShop(1,purchase)).status,200)
 assert.deepEqual((await (await req()).json()).state,purchase)
 assert.equal((await saveShop(2,{...purchase,style:{...style,hat:7+(offset+1)%9}})).status,400)
 assert.equal((await saveShop(2,purchase)).status,200)
}
assert.equal((await req({...beat,visitor:null,ownerKey:testKey,counters:{buyV2_24:1}},'activity')).status,400)
const oldBundle={...empty,points:3500,owned:[7,9],shopSpent:3500,style:{...empty.style,shoes:6,hat:10}}
files[testKey]={revision:1,state:oldBundle}
assert.equal((await saveShop(1,{...oldBundle,owned:[7,9,18],shopSpent:4800,points:4800})).status,400)
const withTopHat={...oldBundle,owned:[7,9,23],shopSpent:5400,points:5400,style:{...oldBundle.style,hat:15}}
assert.equal((await saveShop(1,withTopHat)).status,200)
assert.equal((await saveShop(2,{...withTopHat,style:{...withTopHat.style,hat:8}})).status,200)
files[testKey]={revision:1,state:empty}
const oxford={...empty,points:3900,shopSpent:3900,owned:[9],style:{...empty.style,shoes:6}}
const oxfordCounters={shop1:1,buyV3_9:1}
assert.equal((await req({...beat,visitor:null,ownerKey:testKey,counters:oxfordCounters},'activity')).status,204)
assert.equal((await req({...beat,counters:oxfordCounters},'guest/activity')).status,400)
assert.equal((await saveShop(1,{...oxford,shopSpent:2500})).status,409)
assert.equal((await saveShop(1,{...oxford,points:3870})).status,400)
assert.equal((await saveShop(1,oxford)).status,200)
assert.equal(files[testKey].state.shopSpent,3900)
const action={tab,area:'city',x:0,z:0,yaw:0,cmd:'score',match_id:tab,ownerKey:testKey,pts:100}
assert.equal((await req(action,'meet')).status,400)
assert.equal((await req({...action,taps:[0,0]},'meet')).status,400)
assert.equal((await req({...action,taps:[0]},'meet')).status,200)
assert.equal(rpcArgs.pts,6)
// Only the verified owner can claim coin stock. The wallet never enters the saved game.
process.env.GROOVE_OWNER_UNLIMITED_COINS='1'
const firstFree={...empty,owned:[10],shopSpent:0,style:{...empty.style,shoes:7}}
assert.equal((await (await req()).json()).unlimitedCoins,undefined)
files[testKey]={revision:1,state:empty}
assert.notEqual((await req({revision:1,state:firstFree,unlimitedCoins:true,ownerKey:testKey})).status,200)
assert.equal((await req({revision:1,state:{...empty,unlimitedCoins:true},ownerKey:testKey})).status,400)
assert.equal((await req({...guestPoll,appearance:firstFree},'guest/meet')).status,400)
user={googleEmailVerified:false,email:access.DASHBOARD_OWNER_EMAIL,googleSub:'owner-wallet-test'}
assert.equal((await req()).status,403)
user.googleEmailVerified=true
const ownerWallet=await (await req()).json()
assert.equal(ownerWallet.unlimitedCoins,true)
const buyAsOwner=(revision,state)=>req({ownerKey:ownerWallet.ownerKey,revision,state})
assert.equal((await buyAsOwner(0,firstFree)).status,200)
assert.deepEqual((await (await req()).json()).state,firstFree)
const freePair={...firstFree,owned:[10,9],style:{...firstFree.style,shoes:6}}
assert.equal((await buyAsOwner(1,freePair)).status,200)
assert.equal((await buyAsOwner(2,{...freePair,style:{...freePair.style,chain:2}})).status,400)
assert.equal((await buyAsOwner(2,{...freePair,style:{...freePair.style,outfit:10}})).status,400)
assert.equal((await buyAsOwner(2,{...freePair,owned:[10,9,24]})).status,400)
assert.equal((await buyAsOwner(2,{...freePair,owned:[9]})).status,400)
delete process.env.GROOVE_OWNER_UNLIMITED_COINS
const regularAgain=await (await req()).json()
assert.equal(regularAgain.unlimitedCoins,undefined)
assert.deepEqual(regularAgain.state,freePair)
assert.equal((await buyAsOwner(2,freePair)).status,200)
assert.notEqual((await buyAsOwner(3,{...freePair,owned:[10,9,23]})).status,200)
assert.equal((await buyAsOwner(3,{...freePair,owned:[10,9,23],points:1900,shopSpent:1900})).status,200)
process.env.GROOVE_OWNER_UNLIMITED_COINS='1'
assert.equal((await buyAsOwner(4,{...freePair,owned:[10,9,23,18],points:1900,shopSpent:1900})).status,200)
assert.equal(files[ownerWallet.ownerKey].state.shopSpent,1900)
process.env.VERCEL_ENV='preview'
assert.equal((await (await req()).json()).unlimitedCoins,undefined)
const src=fs.readFileSync('district/city.js','utf8')
const {battlePatterns,judgeTap,roundScore}=Function(src.slice(src.indexOf('const battlePatterns='),src.indexOf('const bags='))+src.slice(src.indexOf('function judgeTap('),src.indexOf('function reviewRows('))+';return {battlePatterns,judgeTap,roundScore}')()
const tempos=studioTracks.map(t=>t.bpm)
for(const bars of [4,8])for(const i of studioTracks.keys()){
 const seed=368*(24+i)+347
 const round={seed,round_bars:bars,expires:new Date(180000).toISOString()}
 const selected=picker.battleSong(studioTracks,bars,seed)
 const earliest=Math.ceil((8+bars*4)*60000/selected.bpm)
 assert.equal(scoring.battleScore(round,[],earliest-1,tempos),null)
 assert.equal(scoring.battleScore(round,[],earliest,tempos),0)
}
for(const bars of [4,8])for(let seed=0;seed<368;seed++){
 const round={seed,round_bars:bars,expires:new Date(180000).toISOString()}
 const mask=battlePatterns[Math.floor(seed/23)%2][Math.floor(seed/46)%8]
 const targets=[...mask.repeat(bars)].flatMap((v,i)=>v==='1'?[i/2]:[])
 assert.equal(scoring.battleScore(round,targets,0),null)
 assert.equal(scoring.battleScore(round,targets,180000),null)
 assert.equal(scoring.battleScore(round,targets,60000),100)
 const taps=[],points=targets.map(()=>null)
 const inputs=targets.map((t,i)=>t+[-.4,-.25,-.099,0,.15,.3,.4][i%7]).sort((a,b)=>a-b)
 assert.equal(scoring.battleScore(round,[1,0],60000),null)
 for(const u of inputs){
  const hit=judgeTap(targets,points,u)
  if(hit){points[hit.index]=hit.value;taps.push(u)}
 }
 assert.equal(scoring.battleScore(round,taps,60000),roundScore(points).score)
}
console.log('Access, save isolation, score validation and 736 round configurations passed')
})()
