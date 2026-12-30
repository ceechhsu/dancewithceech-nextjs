const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {randomBytes,randomUUID}=require('node:crypto')
const ts=require('typescript')
const {PGlite}=require('@electric-sql/pglite')

function load(name,mocks={}){
 const {outputText}=ts.transpileModule(fs.readFileSync('src/lib/'+name+'.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
 })
 const api={}
 new Function('exports','require',outputText)(api,key=>mocks[key]||require(key))
 return api
}
const scoring=load('groove-score')
const {careerRequest}=load('groove-career',{'@/lib/groove-score':scoring})
const tracks=require('../district/studio-cuts.json')
const bpms=tracks.map(t=>t.bpm)
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i
const key=()=>randomBytes(32).toString('hex')
let db
test.before(async()=>{
 db=new PGlite()
 await db.exec('create role service_role bypassrls;create role anon;create role authenticated;')
 for(const file of fs.readdirSync('supabase/migrations').filter(f=>/_groove_|_guest_full.sql|_daily_odds.sql/.test(f)&&f.endsWith('.sql')).sort()){
  await db.exec(fs.readFileSync('supabase/migrations/'+file,'utf8'))
 }
 await db.exec('set role service_role')
})
test.beforeEach(async()=>{await db.exec('begin')})
test.afterEach(async()=>{await db.exec('rollback')})
test.after(async()=>{await db.close()})

async function dancer(name){
 const actor=key(),visitor=name?undefined:randomUUID()
 let device=key()
 const session=op=>db.query("select groove_device($1,$2,$3,'{}')",[actor,device,op])
 if(name){
  await session('open')
  await db.query('insert into groove_names(actor,nickname) values ($1,$2)',[actor,name])
 }
 const request=(action,extra={})=>careerRequest({action,visitor,...extra},actor,device,!name,bpms,async(who,op,payload)=>{
  const {rows}=await db.query('select groove_career($1,$2,$3,$4) as result',[who,device,op,payload])
  return rows[0].result
 })
 return {request,read:()=>request('read'),secrets:[actor,device,visitor].filter(Boolean),
  signOut:()=>session('release'),signIn:()=>{device=key();return session('open')}}
}

// Seed zero picks the first recording and the sixteen-note chart. Timing
// offsets stay within Perfect. Missing two notes gives 88 and missing one 94.
const street={kind:'battle',opponent:3,level:0,mask:scoring.patterns[0][0],
 bars:4,bpm:bpms[0],slug:tracks[0].slug,seed:0,target:null}
const replay=g=>({kind:'ghost',opponent:3,level:0,ghostId:g.id,mask:g.mask,
 bars:g.bars,bpm:g.bpm,slug:g.slug,seed:g.seed,target:g.score})
async function round(player,chart,missed=0,share=false,started){
 const {ticket}=started??await player.request('begin',chart)
 assert.match(ticket,uuid)
 const taps=[...chart.mask.repeat(chart.bars)].flatMap((note,i)=>note==='1'?[i/2+(i%3-1)*.03]:[]).slice(missed)
 // Simulate the elapsed round in the isolated database. The server still checks the ticket and regrades every tap.
 await db.query("update groove_career_runs set started=clock_timestamp()-interval '60 seconds' where ticket=$1",[ticket])
 const finish={ticket,taps,share,score:100,target:1,nickname:'Imposter'}
 const result=await player.request('finish',finish)
 assert.ok(Array.isArray(result.missions))
 return {result,finish}
}
async function record(player,missed=2){
 const {result}=await round(player,street,missed,true)
 const own=result.ghosts.find(g=>g.own)
 assert.ok(own)
 return own
}
function verifyAlert(data,nickname,score,target,ghostId=null){
 assert.ok(Array.isArray(data.ghostAlerts),'the career data must include ghost alerts')
 assert.equal(data.ghostAlerts.length,1)
 const [alert]=data.ghostAlerts
 assert.match(alert.id,uuid)
 assert.deepEqual(alert,{id:alert.id,nickname,score,target,ghostId})
 return alert
}

test('a personal best against yourself, an NPC, a tie and a loss never notify a player',async()=>{
 const owner=await dancer('Blue Moon'),other=await dancer('Emerald')
 const ghost=await record(owner)
 assert.equal(ghost.score,88)
 // Self challenges may be hidden entirely or playable for practice only.
 const self=await owner.request('begin',replay(ghost))
 if(self?.ticket)await round(owner,replay(ghost),0,false,self)
 else assert.ok([400,403,409].includes(self))
 for(const missed of [2,3])await round(other,replay(ghost),missed)
 const npc=(await other.read()).ghosts.find(g=>g.house)
 await round(other,replay(npc))
 assert.deepEqual((await owner.read()).ghostAlerts,[])
 assert.deepEqual((await other.read()).ghostAlerts,[])
})

test('only the offline owner gets a persistent verified loss alert, and only they can dismiss it',async()=>{
 const owner=await dancer('Blue Moon'),winner=await dancer('Emerald'),other=await dancer('Red Star')
 const ghost=await record(owner)
 assert.deepEqual(await owner.request('ghostCheck'),{latest:null})
 await owner.signOut()
 const challenge=replay(ghost)
 assert.equal(await winner.request('begin',{...challenge,target:1}),409)
 const attempt=await winner.request('begin',challenge)
 assert.equal(await winner.request('finish',{ticket:attempt.ticket,taps:[0,0],score:100}),400)
 const {result,finish}=await round(winner,challenge,1,false,attempt)
 assert.equal(result.ghosts.some(g=>g.own),false,'a win cannot auto-publish a ghost')
 assert.equal(await winner.request('finish',finish),409)
 assert.deepEqual(result.ghostAlerts,[])
 assert.equal(await owner.request('ghostCheck'),409,'a released device cannot poll for new alerts')
 await owner.signIn()
 const data=await owner.read()
 const alert=verifyAlert(data,'Emerald',94,88)
 assert.deepEqual(await owner.request('ghostCheck'),{latest:alert.id})
 assert.equal(await owner.request('dismissAlert',{alertId:'bad-id'}),400)
 const serial=JSON.stringify(data)
 for(const secret of [...owner.secrets,...winner.secrets,finish.ticket,'Imposter'])assert.ok(!serial.includes(secret))
 for(const stranger of [winner,other]){
  assert.deepEqual(await stranger.request('ghostCheck'),{latest:null})
  const publicView=await stranger.read()
  assert.deepEqual(publicView.ghostAlerts,[])
  assert.ok(!JSON.stringify(publicView).includes(alert.id))
  const denied=await stranger.request('dismissAlert',{alertId:alert.id})
  assert.deepEqual(denied.ghostAlerts,[])
  assert.ok(!JSON.stringify(denied).includes(alert.id))
  assert.deepEqual((await owner.read()).ghostAlerts,[alert])
 }
 const dismissed=await owner.request('dismissAlert',{alertId:alert.id})
 assert.deepEqual(dismissed.ghostAlerts,[])
 assert.deepEqual(await owner.request('ghostCheck'),{latest:null})
 assert.deepEqual(dismissed.missions,data.missions)
 assert.equal(dismissed.xp,data.xp)
 assert.equal(dismissed.coins,data.coins)
 assert.ok(dismissed.ghosts.some(g=>g.id===ghost.id&&g.own))
 assert.deepEqual((await owner.read()).ghostAlerts,[])
})

test('a guest winner is anonymous and cannot publish a rematch even if the client requests sharing',async()=>{
 const owner=await dancer('Blue Moon'),guest=await dancer()
 const ghost=await record(owner)
 const {result,finish}=await round(guest,replay(ghost),0,true)
 assert.deepEqual(result.ghostAlerts,[])
 const data=await owner.read()
 const alert=verifyAlert(data,'Guest',100,88)
 assert.equal(await guest.request('ghostCheck'),403)
 assert.equal(await guest.request('dismissAlert',{alertId:alert.id}),403)
 assert.deepEqual(await owner.request('ghostCheck'),{latest:alert.id})
 assert.deepEqual(data.ghosts.filter(g=>!g.house).map(g=>g.id),[ghost.id])
 for(const secret of [...guest.secrets,finish.ticket,'Imposter'])assert.ok(!JSON.stringify(data).includes(secret))
})

test('the alert follows a winner’s latest public recording and honors removal',async()=>{
 const owner=await dancer('Blue Moon'),winner=await dancer('Emerald')
 const ghost=await record(owner)
 const first=await record(winner,1)
 await round(winner,replay(ghost),0)
 const initial=verifyAlert(await owner.read(),'Emerald',100,88,first.id)
 const newer=await record(winner,2)
 assert.notEqual(newer.id,first.id)
 assert.equal(verifyAlert(await owner.read(),'Emerald',100,88,newer.id).id,initial.id)
 await winner.request('remove')
 const data=await owner.read()
 assert.equal(verifyAlert(data,'Emerald',100,88).id,initial.id)
 assert.ok(!data.ghosts.some(g=>g.id===newer.id))
 assert.equal(await owner.request('begin',replay(newer)),409)
})

test('challenge back still works when eight newer recordings have displaced the winner from the public list',async()=>{
 const owner=await dancer('Blue Moon'),winner=await dancer('Emerald')
 const ghost=await record(owner)
 const {result}=await round(winner,replay(ghost),1,true)
 const take=result.ghosts.find(g=>g.own)
 assert.equal(take.score,94)
 // Avoid relying on timestamp ordering between fast in-process database calls.
 await db.query("update groove_ghosts set finished=clock_timestamp()-interval '1 hour' where recording=$1",[take.id])
 for(let i=0;i<8;i++)await record(await dancer('Dancer '+i))
 const outside=await (await dancer('Red Star')).read()
 assert.ok(!outside.ghosts.some(g=>g.id===take.id))
 const data=await owner.read()
 const alert=verifyAlert(data,'Emerald',94,88,take.id)
 const rematches=data.ghosts.filter(g=>g.id===alert.ghostId)
 assert.equal(rematches.length,1)
 assert.equal(rematches[0].own,false)
 assert.equal(rematches[0].nickname,'Emerald')
 const back=await round(owner,replay(rematches[0]),0)
 assert.ok(back.result.xp>data.xp)
 assert.deepEqual(back.result.ghostAlerts,(await owner.read()).ghostAlerts)
 verifyAlert(await winner.read(),'Blue Moon',100,94,ghost.id)
})

test('repeat wins coalesce, and replacing the recording mid-round cannot lose or misdirect an alert',async()=>{
 const owner=await dancer('Blue Moon'),winner=await dancer('Emerald')
 const first=await record(owner)
 const attempt=await winner.request('begin',replay(first))
 const second=await record(owner,1)
 // The ticket still targets the original 88, even though the public ghost now scores 94.
 await round(winner,replay(first),1,false,attempt)
 const initial=verifyAlert(await owner.read(),'Emerald',94,88)
 await round(winner,replay(second))
 const fresh=verifyAlert(await owner.read(),'Emerald',100,94)
 assert.notEqual(fresh.id,initial.id)
 assert.deepEqual(await owner.request('ghostCheck'),{latest:fresh.id})
 await round(winner,replay(second))
 assert.deepEqual((await owner.read()).ghostAlerts,[fresh])
 await owner.request('dismissAlert',{alertId:initial.id})
 assert.deepEqual((await owner.read()).ghostAlerts,[fresh])
})

test('polling reports only the newest unread ID, then reveals the older challenge after dismissal',async()=>{
 const owner=await dancer('Blue Moon'),first=await dancer('Emerald'),second=await dancer('Red Star')
 const ghost=await record(owner)
 await round(first,replay(ghost))
 const earlier=verifyAlert(await owner.read(),'Emerald',100,88)
 await round(second,replay(ghost),1)
 const {ghostAlerts:[latest,previous]}=await owner.read()
 assert.equal(latest.nickname,'Red Star')
 assert.deepEqual(previous,earlier)
 assert.deepEqual(await owner.request('ghostCheck'),{latest:latest.id})
 const updated=await owner.request('dismissAlert',{alertId:latest.id})
 assert.deepEqual(updated.ghostAlerts,[earlier])
 assert.deepEqual(await owner.request('ghostCheck'),{latest:earlier.id})
})
