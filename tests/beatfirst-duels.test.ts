import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { duelRequest, type Duel, type DuelStore } from '../src/lib/beatfirst-duels'
import { eventKey, notification } from '../studio/notification-state'
import charts from '../src/lib/beatfirst-studio-charts.json'

const origin='https://game.example.test'
function setup(format=3,level=15){
  let stored:Duel|null=null, sent=0
  const id=randomUUID()
  const store:DuelStore={
    async nickname(){return null},
    async reserve(duel){if(stored)return false;stored=structuredClone(duel);return true},
    async load(key){return key===id?structuredClone(stored):null},
    async list(){return stored?[stored]:[]},
    async update(duel){
      if(stored?.version!==duel.version)return false
      stored=structuredClone({...duel,version:duel.version+1})
      return true
    }
  }
  const call=async (user:string,action:string,options:Record<string,unknown>={},emailEnabled=true)=>{
    const req=new Request(origin+'/api/beatfirst/studio/challenge',{method:'POST',
      headers:{origin,'x-beatfirst-owner':'google:'+user,'content-type':'application/json'},
      body:JSON.stringify({action,id,...options})})
    const res=await duelRequest(req,{store:()=>store,emailEnabled,
      session:async()=>user?{user:{googleSub:user,googleEmailVerified:true,email:user+'@gmail.com'}}:null,
      invite:async()=>{sent++}})
    return {status:res.status,...await res.json()}
  }
  const create=()=>call('playera','create',{level,format,email:'playerb@gmail.com'})
  const {offsets,bpm}=charts[level-1]
  const perfect=offsets.map(n=>n*60_000/bpm)
  return {call,create,sent:()=>sent,perfect,get:()=>stored}
}
test('invites require distinct Gmail accounts, private acceptance and no live mail in tests',async()=>{
  const {call,create,sent,get}=setup()
  assert.equal((await call('','list')).status,401)
  for(const email of ['player.a@gmail.com','playera@gmail.com','friend@example.com','bad','a@gmail.com,b@gmail.com']){
    assert.equal((await call('playera','create',{email,format:1,level:24})).status,400)
  }
  assert.equal((await call('playera','create',{},false)).status,503)
  assert.equal(sent(),0)
  assert.equal((await create()).match.status,'invited')
  assert.equal((await create()).status,429)
  assert.equal(sent(),1)
  assert.doesNotMatch(JSON.stringify(get()),/@gmail/)
  assert.equal((await call('thirdparty','view')).status,404)
  assert.deepEqual((await call('thirdparty','list')).matches,[])
  assert.equal((await call('playera','accept')).status,409)
  assert.equal((await call('playera','submit')).status,409)
  assert.equal((await call('playerb','decline')).match.status,'declined')
  assert.equal((await call('playerb','accept')).status,409)
})
test('both players see invitation, acceptance, readiness and private results in their own feeds',async()=>{
  const {create,call,perfect}=setup(1)
  const feed=async(user:string)=>(await call(user,'list')).matches[0]
  await create()
  const host=await feed('playera'),guest=await feed('playerb')
  assert.equal(notification(host).title,'Challenge sent')
  assert.equal(notification(guest).title,host.you+' challenged you')
  assert.equal(await feed('other'),undefined)
  await call('playerb','accept')
  const turn=await feed('playera')
  assert.notEqual(eventKey(host),eventKey(turn))
  assert.match(notification(turn).title,/accepted/)
  await call('playerb','submit',{token:turn.token,taps:perfect})
  const wait=await feed('playerb'),ready=await feed('playera')
  assert.equal(notification(wait).title,'Round complete')
  assert.equal(notification(ready).title,'Your turn to play')
  assert.notEqual(eventKey(ready),eventKey(turn))
  assert.deepEqual(ready,{...turn,friendReady:true})
  assert.equal(wait.last,null)
  assert.equal(ready.last,null)
  assert.doesNotMatch(JSON.stringify([ready,wait]),/gmail|google:|pending|invitee|sender|opponent/)
  assert.ok(!eventKey(ready).includes(turn.token))
  await call('playera','submit',{token:turn.token,taps:[]})
  assert.deepEqual((await feed('playera')).last,[0,100])
  assert.deepEqual((await feed('playerb')).last,[100,0])
  assert.equal(notification(await feed('playerb')).title,'You won!')
  assert.notEqual(eventKey(await feed('playerb')),eventKey(wait))
})

test('only the sender can cancel and both notifications close',async()=>{
  const {create,call}=setup()
  await create()
  assert.equal((await call('playerb','cancel')).status,409)
  assert.equal((await call('playera','cancel')).status,200)
  for(const user of ['playera','playerb']){
    const m=(await call(user,'list')).matches[0]
    assert.equal(m.status,'cancelled')
    assert.equal(notification(m).title,'Challenge canceled')
  }
  assert.equal((await call('playerb','accept')).status,409)
})
for (const format of [1,3,5])test('format '+format+' uses fresh private rounds, simultaneous submissions and tie replays',async()=>{
  const {create,call,perfect}=setup(format)
  await create()
  const a=(await call('playerb','accept')).match
  assert.equal(a.level,15)
  assert.equal(a.token.length,36)
  assert.equal((await call('playera','submit',{token:a.token,taps:[],score:100})).status,400)
  const tied={token:a.token,taps:perfect}
  await Promise.all([call('playera','submit',tied),call('playerb','submit',tied)])
  const again=(await call('playera','submit',tied)).match
  assert.deepEqual(again.last,[100,100])
  assert.equal(again.submitted,false)
  assert.equal(again.wins,0)
  assert.equal(again.round,2)
  let current=again,finalToken=''
  for(let i=1;i<=Math.ceil(format/2);i++){
    const token=current.token
    finalToken=token
    await call('playerb','submit',{token,taps:[]})
    await call('playerb','submit',{token,taps:perfect})
    const view=(await call('playera','view')).match
    assert.deepEqual(view,{...current,friendReady:true})
    assert.doesNotMatch(JSON.stringify(view),/gmail|google:|pending|invitee/)
    current=(await call('playera','submit',{token,taps:perfect})).match
    assert.equal(current.wins,i)
    assert.deepEqual(current.last,[100,0])
  }
  assert.equal(current.status,'finished')
  assert.equal(current.token,null)
  assert.deepEqual((await call('playera','submit',{token:finalToken,taps:[]})).match,current)
  const loser=(await call('playerb','view')).match
  assert.deepEqual(loser.last,[0,100])
  assert.equal(loser.losses,current.wins)
  assert.equal((await call('playerb','submit',{token:a.token,taps:perfect})).status,409)
})
test('challenge records stay isolated and duplicate invitations are rate limited',async t=>{
  const db=new PGlite()
  t.after(()=>db.close())
  await db.exec('create role anon;create role authenticated;create role service_role bypassrls;')
  await db.exec(await readFile(new URL('../supabase/migrations/20261219232500_beatfirst_studio_challenges.sql',import.meta.url),'utf8'))
  const reserve=()=>db.query<{ok:boolean}>("select public.beatfirst_reserve_duel(gen_random_uuid(),'one','two','{}') as ok")
  await db.exec('set role service_role')
  assert.equal((await reserve()).rows[0].ok,true)
  assert.equal((await reserve()).rows[0].ok,false)
  for(const role of ['anon','authenticated']){
    await db.exec('set role '+role)
    await assert.rejects(reserve(),/permission denied/)
    await assert.rejects(db.exec('select * from public.beatfirst_duels'),/permission denied/)
  }
})
