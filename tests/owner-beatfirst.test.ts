import assert from 'node:assert/strict'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { summarizeSaves, daysEnding, report } from '../src/lib/owner-dashboard/beatfirst'
const asOf = '2026-12-14T04:30:00Z'
const make = (user_id:string,level_id:number,score:number,saved_at:string) => ({user_id,level_id,score,saved_at})
const saves = [
  make('google:a',1,99,'2026-12-13T07:59:00Z'),
  make('google:a',13,85,'2026-12-13T08:00:00Z'),
  make('google:a',13,96,'2026-12-14T01:00:00Z'),
  make('google:a',13,70,'2026-12-13T08:01:00Z'),
  make('google:b',24,100,asOf),
  make('google:c',1,100,asOf),
  make('google:d',1,30,'2026-12-07T07:59:59Z')
]
const emails = new Map([['google:a','test@example.invalid'],['google:b','dancewithceech@gmail.com'],['google:c','owner-test@example.invalid']])
const snap=summarizeSaves(saves,emails,asOf,['owner-test@example.invalid'])
test('BeatFirst counts accounts, distinct Pacific days and correct chart time, isolates tests and does not emit raw IDs',()=>{
  const r=report(snap,7,false)
  assert.equal(r.people.length,1)
  assert.equal(r.people[0].active,2)
  assert.equal(r.people[0].highest,13)
  assert.equal(r.people[0].recent.latest,96)
  assert.equal(r.people[0].best,99)
  assert.equal(r.average,87.5)
  assert.equal(r.rounds,4)
  assert.equal(r.levels[12].passed,1)
  assert.equal(r.levels[12].count,3)
  assert.equal(r.levels[12].players,1)
  assert.ok(Math.abs(r.duration-112*60/92)<.01)
  assert.deepEqual(r.daily.slice(-2),[['2026-12-12',1],['2026-12-13',3]])
  assert.equal(report(snap,1,false).rounds,3)
  assert.equal(report(snap,7,true).rounds,6)
  assert.equal(report(snap,30,false).rounds,5)
  assert.equal(JSON.stringify(snap).includes('google:'),false)
  assert.deepEqual(daysEnding('2026-03-09T07:30:00Z',3),['2026-03-07','2026-03-08','2026-03-09'])
})
test('Unmatched accounts are distinct and unknown coverage is explicit',()=>{
  const partial=summarizeSaves(saves,null,asOf)
  assert.equal(partial.directoryAvailable,false)
  assert.equal(report(partial,7,false).people.length,3)
  assert.equal(report(summarizeSaves([],null,asOf),1,false).average,null)
  assert.throws(()=>summarizeSaves([make('a',25,10,asOf)],null,asOf))
})
test('Owner authorization before network access, paged reads and no partial totals',()=>{
  execFileSync(process.execPath,['--conditions=react-server','--import','tsx','--eval',`
    const assert = require('node:assert/strict')
    let session=null
    require.cache[require.resolve('./src/auth.ts')]={exports:{auth:async()=>session}}
    const {loadBeatFirstReport}=require('./src/lib/owner-dashboard/beatfirst-server.ts')
    let calls=0, fail=false
    global.fetch=async (input,init)=>{
      calls++
      const url=new URL(input)
      assert.equal(init.cache,'no-store')
      if(url.pathname.endsWith('owner_account_directory')){
        assert.ok(url.searchParams.has('expires_at'))
        return Response.json([{user_id:'a',email:'d@example.invalid'}],{headers:{'content-range':'0-0/1'}})
      }
      if(url.pathname.endsWith('beatfirst_studio_activity')) return Response.json([],{headers:{'content-range':'*/0'}})
      assert.ok(url.pathname.endsWith('beatfirst_studio_attempts'))
      assert.equal(url.searchParams.getAll('saved_at').length,2)
      const offset=Number(url.searchParams.get('offset'))
      return Response.json(offset&&fail?[]:[{user_id:'a',level_id:offset+1,score:94,saved_at:new Date().toISOString()}],{headers:{'content-range':offset+'-'+offset+'/2'}})
    }
    ;(async()=>{
      await assert.rejects(loadBeatFirstReport(),{status:401})
      session={user:{googleEmailVerified:true,email:'other@example.invalid',googleSub:'other'}}
      await assert.rejects(loadBeatFirstReport(),{status:403})
      session.user.email='dancewithceech@gmail.com'
      await assert.rejects(loadBeatFirstReport(),{status:404})
      assert.equal(calls,0)
      process.env.OWNER_DASHBOARD_ENABLED='true'
      const report=await loadBeatFirstReport()
      assert.equal(calls,4)
      assert.equal(report.activity.periods[0].total.plays,0)
      assert.equal(report.players[0].label,'d@example.invalid')
      assert.equal(report.players[0].buckets.length,2)
      fail=true
      await assert.rejects(loadBeatFirstReport(),/Incomplete/)
    })()
  `],{env:{PATH:process.env.PATH,NODE_ENV:'test',VERCEL_ENV:'production',BEATFIRST_STUDIO_ENABLED:'1',BEATFIRST_SUPABASE_URL:'https://stub.invalid',BEATFIRST_SUPABASE_SERVICE_ROLE_KEY:'stub',OWNER_DIRECTORY_SUPABASE_URL:'https://stub.invalid',OWNER_DIRECTORY_SUPABASE_SERVER_KEY:'stub'}})
})
