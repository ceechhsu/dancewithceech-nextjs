const test=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const ts=require('typescript')

const hash=s=>createHash('sha256').update(s).digest('hex')
const tab='11111111-1111-4111-8111-111111111111'
const guestId='guest:'+hash('guest:'+tab)
const playerId=hash('groove:1234')
function load(file,mocks={},env={}){
 const js=ts.transpileModule(fs.readFileSync('src/'+file+'.ts','utf8'),{
  compilerOptions:{esModuleInterop:true,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 }).outputText
 const out={}
 new Function('require','exports','process',js)(k=>mocks[k]||(k.startsWith('node:')?require(k):{}),out,{cwd:()=>process.cwd(),env})
 return out
}
const scoring=load('lib/groove-score')
function game(signed=false,enabled=true){
 const calls=[]
 const user=signed?{googleEmailVerified:true,email:'dancer@example.invalid',googleSub:'1234'}:null
 const auth=async()=>({user})
 const client=()=>({rpc:async(name,args)=>{
  calls.push({name,args})
  return {data:name==='groove_spotlight'?{now:1000}:[]}
 }})
 const app=load('app/groove/[[...file]]/route',{
  '@/auth':{auth},
  'node:fs/promises':{readFile:fs.promises.readFile,stat:async()=>({isFile:()=>true,size:1000})},
  '@/lib/groove-career':load('lib/groove-career',{'@/lib/groove-score':scoring}),
  '@/lib/owner-dashboard/access':{ownerAccess:()=>signed?200:401},
  '@/lib/groove-score':scoring,
  '@/lib/beatfirst-engagement-config':{productionDatabaseHost:'db.invalid',beatFirstStudioEnabled:()=>true},
  '@/lib/beatfirst-studio-store':{studioClient:client,resolveStudioDatabaseConfig:()=>({url:'https://db.invalid'})}
 },{VERCEL_ENV:'production',GROOVE_BETA_ENABLED:enabled?'1':'0',GROOVE_STUDIO_INSTRUMENTALS:'1'})
 const req=(file,body,headers={})=>app.POST(new Request('https://dance.invalid/groove/'+file,{
  method:'POST',headers:{'x-groove-tab':tab,origin:'https://dance.invalid',host:'dance.invalid','content-type':'application/json',...headers},
  body:typeof body==='string'?body:JSON.stringify(body)
 }),{params:Promise.resolve({file:file.split('/')})})
 return {req,calls}
}

test('Spotlight is server scheduled, tab scoped for guests and private per account',async()=>{
 const {req,calls}=game()
 assert.equal((await game(false,false).req('guest/spotlight',{})).status,404)
 assert.equal((await req('spotlight',{})).status,401)
 assert.equal((await req('guest/spotlight',{ownerKey:playerId})).status,403)
 assert.equal((await req('guest/spotlight',{}, {origin:'https://untrusted.invalid'})).status,403)
 assert.equal((await req('guest/spotlight',{}, {'x-groove-tab':'missing'})).status,403)
 for(const body of [{hour:1},{who:'other'},{now:1},'bad json',[],null]){
  assert.equal((await req('guest/spotlight',body)).status,400)
 }
 assert.equal(calls.length,0)
 const show=await req('guest/spotlight',{})
 assert.equal(show.status,200)
 assert.match(show.headers.get('cache-control'),/no-store/)
 assert.deepEqual(await show.json(),{now:1000})
 assert.deepEqual(calls,[{name:'groove_spotlight',args:{who:guestId}}])
 const member=game(true)
 assert.equal((await member.req('spotlight',{ownerKey:'another'})).status,403)
 assert.equal((await member.req('spotlight',{ownerKey:playerId})).status,200)
 assert.deepEqual(member.calls,[{name:'groove_spotlight',args:{who:playerId}}])
})
test('only server-judged, rounded beat positions reach the performance tape',async()=>{
 const {req,calls}=game()
 const finish=(level,taps)=>req('guest/ranking',{level,action:'finish',attempt:tab,taps,replay:[77],points:100})
 assert.equal((await finish(0,[0,0])).status,400)
 assert.equal((await finish(24,{L:['bad'],R:[1]})).status,400)
 assert.deepEqual(calls,[])
 assert.equal((await finish(0,[-.123456,1.000042])).status,200)
 assert.equal(calls[0].name,'groove_studio_board')
 assert.deepEqual(calls[0].args.replay,[-.123,1])
 assert.notEqual(calls[0].args.points,100)
 assert.equal((await finish(24,{L:[0,2],R:[1,3]})).status,200)
 assert.deepEqual(calls[1].args.replay,[0,1,2,3])
 assert.equal((await req('guest/ranking',{action:'read',level:24})).status,200)
 assert.equal('replay' in calls[2].args,false)
})
