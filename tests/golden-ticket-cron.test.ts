import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { GET } from '../src/app/api/cron/golden-ticket-draw/route'

const url = 'https://dancewithceech.com/api/cron/golden-ticket-draw'
const noon = Date.parse('2027-01-06T12:00:00-08:00')
const host = 'https://ywianppupnxduthvyeyb.supabase.co'
const call = (secret = 'cron-fixture') => GET(new Request(url, { headers: { authorization: 'Bearer ' + secret } }))

test('production cron runs at January 6 noon PST, denies other callers and skips other years', async t => {
  const config = JSON.parse(readFileSync('vercel.json','utf8'))
  assert.ok(config.crons.some((c: {path:string,schedule:string}) =>
    c.path === new URL(url).pathname && c.schedule === '*/5 0-7,20-23 6-7 1 *'))
  assert.equal(new Date(noon).toISOString(), '2027-01-06T20:00:00.000Z')
  const env = { ...process.env }
  t.after(() => { process.env = env })
  t.mock.timers.enable({ apis: ['Date'], now: noon })
  let requests = 0
  t.mock.method(globalThis, 'fetch', async () => { requests++; throw Error('offline') })
  Object.assign(process.env, {
    VERCEL_ENV:'production', VERCEL_TARGET_ENV:'production', GOLDEN_TICKET_PREVIEW:'',
    GOLDEN_TICKET_DISABLED:'', BEATFIRST_STAGING_ISOLATION:'', CRON_SECRET:'cron-fixture',
    NEXT_PUBLIC_SUPABASE_URL:host, SUPABASE_SECRET_KEY:'dummy', ATTENDANCE_SUPABASE_URL:'',
  })
  assert.equal((await call('not-matching')).status, 401)
  assert.equal((await GET(new Request(url))).status, 401)
  delete process.env.CRON_SECRET
  assert.equal((await call('undefined')).status, 401)
  process.env.CRON_SECRET = 'cron-fixture'
  process.env.VERCEL_ENV = 'preview'
  assert.equal((await call()).status, 404)
  process.env.VERCEL_ENV = 'production'
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://wrong.invalid'
  assert.equal((await call()).status, 503)
  process.env.NEXT_PUBLIC_SUPABASE_URL = host
  for (const now of [noon - 1, noon + 12 * 3600000, noon + 365 * 86400000]) {
    t.mock.timers.setTime(now)
    assert.deepEqual(await (await call()).json(),{status:'outside-window'})
  }
  assert.equal(requests, 0)
})

test('only the three winners receive individual notices, even after a lost receipt and partial send failure', async t => {
  const env = { ...process.env }
  t.after(() => { process.env = env })
  Object.assign(process.env, {
    VERCEL_ENV:'production', VERCEL_TARGET_ENV:'production', GOLDEN_TICKET_PREVIEW:'',
    GOLDEN_TICKET_DISABLED:'', BEATFIRST_STAGING_ISOLATION:'', CRON_SECRET:'cron-fixture',
    ATTENDANCE_SUPABASE_URL:host, ATTENDANCE_SUPABASE_SERVICE_ROLE_KEY:'offline', RESEND_API_KEY:'fixture',
  })
  t.mock.timers.enable({ apis:['Date'], now:noon })
  const rows = [1,2,3].map(place => ({place,ticket_id:'ticket'+place,email:'winner'+place+'@example.org'}))
  const sent = new Map<string,string>()
  const recorded = new Set<number>()
  const attempts:string[] = []
  let calls = 0
  t.mock.method(globalThis,'fetch',async (input: string | URL, options: RequestInit) => {
    const endpoint = String(input)
    const payload = JSON.parse(String(options.body))
    if (endpoint === host + '/rest/v1/rpc/golden_ticket_draw') {
      calls++
      return Response.json({status:'ready',pending:rows.filter(w=>!recorded.has(w.place))})
    }
    if (endpoint === host + '/rest/v1/rpc/golden_ticket_mark_sent') {
      if (calls === 1 && payload.p_place === 1) return Response.json(false)
      if (payload.p_ticket_id !== 'ticket'+payload.p_place || payload.p_message_id !== 'receipt-'+payload.p_place) return Response.json(false)
      recorded.add(payload.p_place)
      return Response.json(true)
    }
    if (endpoint !== 'https://api.resend.com/emails') throw Error('Unexpected endpoint')
    const place = rows.find(w => w.email === payload.to[0])!.place
    const key = new Headers(options.headers).get('idempotency-key')!
    attempts.push(key)
    if (calls === 1 && place === 2) return new Response('private error',{status:429})
    if (sent.has(key) && sent.get(key) !== options.body) return new Response(null,{status:409})
    sent.set(key,String(options.body))
    return Response.json({id:'receipt-'+place})
  })
  const first = await call()
  assert.equal(first.status,503)
  assert.doesNotMatch(await first.text(), /example.org|private error|ticket1/)
  assert.deepEqual([...recorded],[3])
  t.mock.timers.tick(5*60*1000)
  assert.deepEqual(await (await call()).json(),{status:'complete',accepted:2})
  assert.deepEqual(await (await call()).json(),{status:'complete',accepted:0})
  assert.equal(recorded.size,3)
  assert.equal(sent.size,3)
  assert.equal(attempts.length,5)
  for (const row of rows) {
    const message=JSON.parse(sent.get('new-year-2027/winner/' + row.ticket_id)!)
    assert.deepEqual(message.to,[row.email])
    assert.equal(message.reply_to,'dancewithceech@gmail.com')
    assert.ok(!message.cc && !message.bcc)
    assert.ok(message.subject.includes([60,30,10][row.place-1]+'-minute'))
    assert.match(message.text,/72 hours/)
    assert.match(message.text,/private link/)
    assert.doesNotMatch(message.text,/@example.org/)
  }
})

test('only the verified owner can load the live report and the query is uncached', () => {
  execFileSync(process.execPath,['--conditions=react-server','--import','tsx','--eval',`
    const assert=require('node:assert/strict')
    let session=null,calls=0
    require.cache[require.resolve('./src/auth.ts')]={exports:{auth:async()=>session}}
    const report={asOf:'2026-12-30T20:00:00Z',drawnAt:null,entrants:[],winners:[]}
    global.fetch=async (url,init)=> {
      calls++
      assert.equal(String(url),'https://ywianppupnxduthvyeyb.supabase.co/rest/v1/rpc/golden_ticket_report')
      assert.equal(init.cache,'no-store')
      return Response.json(report)
    }
    Object.assign(process.env, {OWNER_DASHBOARD_ENABLED:'true', VERCEL_ENV:'production',VERCEL_TARGET_ENV:'production',
      ATTENDANCE_SUPABASE_URL:'https://ywianppupnxduthvyeyb.supabase.co', ATTENDANCE_SUPABASE_SERVICE_ROLE_KEY:'fixture',
      BEATFIRST_STAGING_ISOLATION:'',GOLDEN_TICKET_PREVIEW:'',GOLDEN_TICKET_DISABLED:''})
    const {loadGoldenTicketReport:load}=require('./src/lib/owner-dashboard/golden-ticket-server.ts')
    ;(async()=>{
      await assert.rejects(load(),{status:401})
      session={user:{email:'guest@example.org',googleEmailVerified:true,googleSub:'1'}}
      await assert.rejects(load(),{status:403})
      session.user.email='dancewithceech@gmail.com'
      session.user.googleEmailVerified=false
      await assert.rejects(load(),{status:403})
      session.user.googleEmailVerified=true
      process.env.VERCEL_ENV='preview'
      await assert.rejects(load(),{status:404})
      process.env.VERCEL_ENV='production'
      process.env.OWNER_DASHBOARD_ENABLED='false'
      await assert.rejects(load(),{status:404})
      assert.equal(calls,0)
      process.env.OWNER_DASHBOARD_ENABLED='true'
      assert.deepEqual(await load(),report)
      assert.equal(calls,1)
    })().catch(e=>{console.error(e);process.exitCode=1})
  `])
})
