import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { activity, type EventRow } from '../src/lib/beatfirst-activity'
import { buildActivity, type Observation } from '../src/lib/owner-dashboard/beatfirst-activity'
import { phaseAt, launch, end, scoringChange, requiredAt } from '../src/lib/beatfirst-trial'
import { canPlay, readHandoff, resumeLevel } from '../studio/access'
import { configureRules, passed, target } from '../studio/lessons'

test('Immediate rollout boundaries, guest gates and both pass proofs',()=>{
  for (const [stamp,before,during] of [[launch,'setup','trial'],[end,'trial','complete']]) {
    assert.equal(phaseAt(stamp),during)
    assert.equal(phaseAt(new Date(Date.parse(stamp)-1).toISOString()),before)
  }
  assert.equal(phaseAt('2026-12-19T22:10:00.000Z'),'trial')
  assert.equal(Date.parse(end)-Date.parse(launch),14*86400000)
  configureRules(true)
  assert.deepEqual([0,1,2,3,23].map(target),[70,75,80,80,95])
  assert.equal(canPlay([69],1,false),false)
  assert.equal(canPlay([70],1,false),true)
  assert.equal(canPlay([70,75],2,false),false)
  assert.equal(resumeLevel([70,75,80,79],true),3)
  assert.equal(passed(74,1),false)
  const created=Date.now(),id=randomUUID(),second={id:randomUUID(),taps:[1,2],created}
  const raw=JSON.stringify({id,created,taps:[0],second})
  assert.deepEqual(readHandoff(raw,id,created).map(p=>p.levelId),[1,2])
  assert.equal(readHandoff(raw,second.id,created).length,0)
  assert.equal(readHandoff(raw,id,created+900001).length,0)
  configureRules(false)
  assert.equal(requiredAt(1,'2026-12-01T00:00:00.000Z'),95)
  assert.equal(requiredAt(1,launch),80)
  assert.equal(requiredAt(1,scoringChange),70)
  assert.equal(requiredAt(1,end),70)
  assert.equal(resumeLevel([70,75,79],true),2)
  assert.equal(resumeLevel([70,75,79],false),0)
  configureRules(false)
})

test('only bounded same-origin activity, no claimed accounts, test users or client clocks',async()=>{
  const origin='https://game.example',events:EventRow[]=[]
  const start={browser:randomUUID(),session:randomUUID(),id:randomUUID(),level:1,event:'start',ms:0,score:null}
  async function post(data:object,auth:unknown=null,source=origin){
    const req=new Request(origin+'/api/beatfirst/studio/activity',{method:'POST',headers:{origin:source,'content-type':'application/json'},body:JSON.stringify(data)})
    return (await activity(req,async()=>auth,async row=>{events.push(row)})).status
  }
  assert.equal(await post(start,null,'https://elsewhere.example'),403)
  for(const change of [{user_id:'fake'},{ms:9000},{id:'bad'},{level:3},{level:0,event:'signin'},{event:'end',ms:123,score:90},{event:'end',ms:99999},{recorded_at:'now'}]) {
    assert.equal(await post({...start,...change}),400)
  }
  const user={googleEmailVerified:true,googleSub:'player'}
  assert.equal(await post(start,{user:{...user,email:'dancewithceech@gmail.com'}}),204)
  assert.equal(events.length,0)
  assert.equal(await post(start),204)
  assert.equal(await post({...start,event:'end',ms:10435,score:90}),204)
  assert.equal(await post({...start,event:'signin',level:0},{user}),204)
  assert.deepEqual(events.map(e=>e.user_id),[null,null,'google:player'])
})

test('one fresh player per cohort, first session only, Pacific next day and no raw IDs',()=>{
  const make=(id:string,at:string,level:number,user:string|null=null,session='tab1'):Observation=>({
    round_id:id,browser_id:'browser-'+id[0],session_id:session,level_id:level,
    recorded_at:at,event:level?'start':'signin',score:null,active_ms:0,user_id:user})
  const a=make('a1',launch,1)
  const b=make('b1','2026-12-28T07:45:00Z',1)
  const rows:Observation[]=[a,{...a,event:'end',active_ms:1100,score:94},
    make('a2','2026-12-19T23:10:00Z',2,'google:other','elsewhere'),
    b,{...b,event:'end',active_ms:1100,score:80},
    make('b2','2026-12-28T07:46:00Z',2),
    make('bs','2026-12-28T07:47:00Z',0,'google:test'),
    make('b3','2026-12-28T08:05:00Z',3,'google:test'),
    make('b4','2026-12-28T09:15:00Z',1,'google:test','tab2')]
  const data=buildActivity(rows,new Map([['google:test','Test']]),'2026-12-29T08:00:00Z')
  assert.deepEqual(data.trial,{first:2,passed1:2,started2:1,passed2:0,signed:1,started3:1,eligible:2,returned:1})
  assert.equal(buildActivity(rows,null,'2026-12-28T23:30:00Z').trial.eligible,1)
  const week=data.periods[2]
  assert.equal(week.people.length,1)
  assert.equal(week.people[0].label,'Test')
  assert.deepEqual(week.total,{players:1,plays:4,completed:1,ms:1100})
  assert.equal(data.periods[1].total.plays,2)
  assert.doesNotMatch(JSON.stringify(data),/google:|browser-|tab1/)
})

test('activity migration blocks browser roles and duplicate retries, including out of order ends',async()=>{
  const db=new PGlite()
  try {
    await db.exec('create role anon;create role authenticated;create role service_role bypassrls;create schema cron;create function cron.schedule(text,text,text) returns int language sql as $$select 1$$;')
    await db.exec(await readFile('supabase/migrations/20261219220000_beatfirst_studio_activity.sql','utf8'))
    const id=randomUUID()
    for(const role of ['anon','authenticated']) {
      await db.exec('set role '+role)
      await assert.rejects(db.exec('select * from public.beatfirst_studio_activity'),/permission denied/)
      await db.exec('reset role')
    }
    await db.exec('set role service_role')
    for(const event of ['end','start','start','end']) {
      await db.query('insert into public.beatfirst_studio_activity(round_id,event,session_id,browser_id,level_id,active_ms) values ($1,$2,$3,$4,1,0) on conflict(round_id,event) do nothing',[id,event,id,id])
    }
    assert.equal((await db.query('select * from public.beatfirst_studio_activity')).rows.length,2)
  } finally { await db.close() }
})
