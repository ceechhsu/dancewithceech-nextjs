const ts=require('typescript'),fs=require('fs'),assert=require('node:assert/strict')
const load=(path,mocks={})=>{
const src=ts.transpileModule(fs.readFileSync('src/'+path+'.ts','utf8'),{compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText
let out={}
new Function('require','exports',src)(key=>mocks[key]||require(key),out)
return out
}
const scoring=load('lib/groove-score')
const {empty,valid}=load('lib/district')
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
let rpcArgs
const studioClient=()=>({
 from(name){
  if(name!=='groove_duels')return from()
  return {select(){return this},eq(){return this},async maybeSingle(){
   return {data:{a:require('crypto').createHash('sha256').update(testKey+tab).digest('hex'),seed:0,round_bars:4,expires:new Date(Date.now()+120000).toISOString()}}
  }}
 },
 async rpc(_,args){rpcArgs=args.args
 if(_==='groove_daily')return {data:{boxes:[{},{},{}],wear:['cap'],coins:25}}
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
const app=load('app/groove/[[...file]]/route',{'node:crypto':{...crypto,createHash(...args){
 const hash=crypto.createHash(...args)
 return {update(value){return value==='approved@example.org'?{digest:()=>fs.readFileSync('src/app/groove/[[...file]]/route.ts','utf8').match(/invited=new Set\(\['([a-f0-9]+)'/)[1]}:hash.update(value)}}
}},'@/lib/groove-store':{storeStatus:async()=>({rare:[]}),openCheckout:async()=>null},'@/lib/groove-score':scoring,'@/lib/groove-login':load('lib/groove-login'),'@/auth':{auth:async()=>({user})},'@/lib/owner-dashboard/access':access,'@/lib/district':{empty,valid},'@/lib/beatfirst-engagement-config':{productionDatabaseHost:'prod.example.org',beatFirstStudioEnabled:()=>true,isBeatFirstStaging:()=>true,beatFirstStagingDatabase:()=>({url:'https://rpqzxwqylxoewhckcknp.supabase.co'})},'@/lib/beatfirst-studio-store':{studioClient,resolveStudioDatabaseConfig:()=>({url:'https://prod.example.org'})}})
const req=(body,file='save')=>app.GET(new Request('https://example.org/groove/'+file,{method:body?'POST':'GET',headers:{'x-groove-tab':tab,origin:'https://example.org',host:'example.org','content-type':'application/json'},body:JSON.stringify(body)}),{params:{file:[file]}})
;(async()=>{
process.env.VERCEL_ENV='production'
delete process.env.GROOVE_BETA_ENABLED
assert.equal((await req()).status,404)
process.env.GROOVE_BETA_ENABLED='1'
assert.equal((await req(undefined,'guest/hall-preview/lockers.webp')).status,404)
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
const beat={visit:tab,visitor:tab,previous:null,bucket:tab,seq:1,ms:30000,counters:{start0:1}}
assert.equal((await req(undefined,'guest/activity.js')).status,200)
assert.equal((await req(beat,'activity')).status,401)
assert.equal((await req(beat,'guest/activity')).status,204)
assert.equal((await req({...beat,counters:{buy0:1}},'guest/activity')).status,400)
assert.equal((await req({...beat,counters:{start24:1}},'guest/activity')).status,400)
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
assert.equal((await req(undefined,'guest/hall-preview/lockers.webp')).status,200)
assert.match(await (await req(undefined,'guest')).text(),/guest\/city.js/)
assert.match(await (await req(undefined,'guest/city.js')).text(),/guest\/music\/district.mp3/)
for(const file of ['three.js','deal.bin','town.bin','ensemble.bin','streets.webp','facades.webp','music/district.mp3','music/1970.mp3'])assert.equal((await req(undefined,'guest/'+file)).status,200)
for(const file of ['save','device','meet','name','../save'])assert.equal((await req(undefined,'guest/'+file)).status,404)
assert.equal((await req({},'guest/city.js')).status,404)
assert.equal((await req({},'checkout')).status,401)
assert.equal((await req({},'guest/checkout')).status,404)
assert.ok(!valid({...empty,style:{...empty.style,outfit:10}}))
assert.ok(valid({...empty,style:{...empty.style,outfit:10}},['zoot']))
assert.ok(!valid({...empty,owned:[0]}))
assert.ok(valid({...empty,points:25,owned:[0],style:{...empty.style,outfit:17}}))
assert.ok(!valid({...empty,points:100,owned:[0,0]}))
assert.ok(!valid({...empty,points:100,owned:[7]}))
const guestPoll={cmd:'poll',area:'city',x:0,z:0,yaw:0,tab,appearance:empty}
assert.equal((await req(guestPoll,'guest/meet')).status,200)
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
assert.equal((await req({...beat,visitor:null,ownerKey:testKey},'activity')).status,204)
assert.equal((await req({...beat,visitor:null,ownerKey:'different'},'activity')).status,403)
assert.equal((await req({ownerKey:testKey},'gifts')).status,200)
assert.equal((await req({ownerKey:testKey},'checkout')).status,404)
assert.equal((await req({ownerKey:testKey,revision:0,state:{...empty,owned:[0],style:{...empty.style,hat:6}}})).status,200)
const action={tab,area:'city',x:0,z:0,yaw:0,cmd:'score',match_id:tab,ownerKey:testKey,pts:100}
assert.equal((await req(action,'meet')).status,400)
assert.equal((await req({...action,taps:[0,0]},'meet')).status,400)
assert.equal((await req({...action,taps:[0]},'meet')).status,200)
assert.equal(rpcArgs.pts,6)
const src=fs.readFileSync('district/city.js','utf8')
const {battlePatterns,judgeTap,roundScore}=Function(src.slice(src.indexOf('const battlePatterns='),src.indexOf('const bags='))+src.slice(src.indexOf('function judgeTap('),src.indexOf('function reviewRows('))+';return {battlePatterns,judgeTap,roundScore}')()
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
