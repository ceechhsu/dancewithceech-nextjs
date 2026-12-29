import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { POST } from '../src/app/api/golden-ticket/route'
import { firstDay, lastDay, ticketDay } from '../src/lib/golden-ticket-window'

const origin = 'https://private.example.test'
const staging = 'https://rpqzxwqylxoewhckcknp.supabase.co'
const production = 'https://ywianppupnxduthvyeyb.supabase.co'
const send = { action: 'send', accepted: true, email: ' Dancer+Test@Gmail.com ' }

async function setup(t: TestContext, live = false) {
  const env = {
    VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview',
    BEATFIRST_STAGING_ISOLATION: '1', GROOVE_HOME_PREVIEW: '1', GOLDEN_TICKET_PREVIEW: '1',
    BEATFIRST_STAGING_SUPABASE_URL: staging, BEATFIRST_STAGING_SUPABASE_SERVICE_ROLE_KEY: 'fixture',
    ATTENDANCE_SUPABASE_SERVICE_ROLE_KEY: '', SUPABASE_SECRET_KEY: '', SUPABASE_SERVICE_ROLE_KEY: '',
    GOLDEN_TICKET_DISABLED: '', RESEND_API_KEY: 'fixture', NEXT_PUBLIC_SUPABASE_URL: '', BEATFIRST_SUPABASE_URL: '', ATTENDANCE_SUPABASE_URL: '',
  }
  if (live) Object.assign(env, {
    VERCEL_ENV: 'production', VERCEL_TARGET_ENV: 'production', GOLDEN_TICKET_PREVIEW: '',
    GROOVE_HOME_PREVIEW: '', BEATFIRST_STAGING_ISOLATION: '', NEXT_PUBLIC_SUPABASE_URL: production,
    SUPABASE_SECRET_KEY: 'prod-fixture',
  })
  const original = { ...process.env }
  Object.assign(process.env, env)
  t.after(() => {
    for (const key of Object.keys(env)) {
      if (original[key] === undefined) delete process.env[key]
      else process.env[key] = original[key]
    }
  })
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(firstDay + 'T23:59:30-08:00') })
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;')
  await db.exec(await readFile(new URL('../supabase/migrations/20261231010000_golden_ticket.sql', import.meta.url), 'utf8'))
  await db.exec('set role service_role')
  const emails: { to: string[], text: string }[] = []
  const provider = { ok: true }
  const requests: string[] = []
  // Route every request to the in-memory database or a local outbox. Never use real credentials or fetch.
  t.mock.method(globalThis, 'fetch', async (input: string | URL, init: RequestInit) => {
    const url = String(input)
    requests.push(url)
    const body = JSON.parse(String(init.body))
    if (url === 'https://api.resend.com/emails') {
      emails.push(body)
      return provider.ok ? Response.json({ id: 'offline' }) : new Response('private provider message', { status: 403 })
    }
    assert.equal(url, (live ? production : staging) + '/rest/v1/rpc/golden_ticket')
    assert.equal(body.p_campaign, live ? 'new-year-2027' : 'new-year-2027-preview')
    const args = [body.p_action, body.p_campaign, body.p_today, body.p_token_hash, body.p_email,
      body.p_code_hash, body.p_network_hash, body.p_session_hash].map(value => value ?? null)
    const result = await db.query<{ data: object }>('select public.golden_ticket($1,$2,$3,$4,$5,$6,$7,$8) as data', args)
    return Response.json(result.rows[0].data)
  })
  async function post(body: object, cookie = '', source = origin) {
    const response = await POST(new Request(origin + '/api/golden-ticket', {
      method: 'POST', headers: { origin: source, 'content-type': 'application/json', 'x-forwarded-for': '192.0.2.1', cookie },
      body: JSON.stringify(body),
    }))
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    const header = response.headers.get('set-cookie') || ''
    return { status: response.status, body: await response.json(), header, cookie: header.split(';')[0] }
  }
  function code() {
    const current = emails.at(-1)?.text.match(/\b\d{6}\b/)?.[0]
    assert.ok(current)
    return current
  }
  return { db, post, emails, code, requests, provider }
}

test('one ticket per Pacific day across retries, browsers and Gmail aliases, with revocable sessions', async t => {
  const { db, post, emails, code } = await setup(t)
  const guest = { verified: false, days: [], today: firstDay }
  assert.deepEqual((await post({ action: 'status' })).body, guest)
  assert.equal((await post({ action: 'claim', email: send.email })).status, 401)
  const challenge = await post(send)
  assert.deepEqual(challenge.body, { sent: true })
  assert.deepEqual(emails[0].to, ['dancer+test@gmail.com'])
  assert.match(challenge.header, /Max-Age=600\b/)
  const reserved = (await db.query<{ code_hash: string, token_hash: string, network_hash: string }>(
    'select code_hash, token_hash, network_hash from public.golden_ticket_requests')).rows[0]
  for (const value of Object.values(reserved)) assert.match(value, /^[0-9a-f]{64}$/)
  assert.notEqual(reserved.token_hash, challenge.cookie.split('=')[1])
  const verify = { action: 'verify', email: send.email, code: code() }
  assert.equal((await post(verify)).status, 401)
  assert.equal((await post({ ...verify, code: '123' }, challenge.cookie)).status, 400)
  assert.equal((await post({ ...verify, email: 'other@example.org' }, challenge.cookie)).status, 401)
  assert.equal((await post({ action: 'claim' }, challenge.cookie)).status, 401)
  const first = await post(verify, challenge.cookie)
  assert.deepEqual(first.body, { verified: true, days: [firstDay], today: firstDay })
  assert.notEqual(first.cookie, challenge.cookie)
  const verified = (await db.query<{ code_hash: null, token_hash: string }>(
    'select code_hash, token_hash from public.golden_ticket_requests')).rows[0]
  assert.equal(verified.code_hash, null)
  assert.notEqual(verified.token_hash, reserved.token_hash)
  assert.notEqual(verified.token_hash, first.cookie.split('=')[1])
  for (const flag of [/Max-Age=604800/, /HttpOnly/, /Secure/, /SameSite=strict/i, /Path=\/api\/golden-ticket/]) {
    assert.match(first.header, flag)
  }
  assert.equal((await post(verify, challenge.cookie)).status, 401)
  assert.deepEqual((await post({ action: 'claim', today: '2030-01-01' }, first.cookie)).body, first.body)
  t.mock.timers.tick(60000)
  const today = ticketDay()
  assert.notEqual(today, firstDay)
  assert.deepEqual((await post({ action: 'status' }, first.cookie)).body, { ...first.body, today })
  const second = { verified: true, days: [firstDay, today], today }
  const alias = await post({ ...send, email: 'd.an.cer@googlemail.com' })
  const [again, other] = await Promise.all([
    post({ action: 'claim' }, first.cookie),
    post({ action: 'verify', code: code() }, alias.cookie),
  ])
  assert.deepEqual(again.body, second)
  assert.deepEqual(other.body, second)
  const forgotten = await post({ action: 'forget' }, first.cookie)
  assert.deepEqual(forgotten.body, { ...guest, today })
  assert.match(forgotten.header, /Max-Age=0\b/)
  assert.equal((await post({ action: 'claim' }, first.cookie)).status, 401)
  assert.deepEqual((await post({ action: 'status' }, other.cookie)).body, second)
  assert.equal((await db.query('select distinct id from public.golden_tickets')).rows.length, 2)
  t.mock.timers.tick(7 * 86400000)
  assert.equal((await post({ action: 'status' }, other.cookie)).body.verified, false)
})

test('preview gate, same-origin JSON, eligibility, exact staging database and email delivery fail closed', async t => {
  const { post, requests, provider, db } = await setup(t)
  process.env.VERCEL_TARGET_ENV = 'production'
  assert.equal((await post(send)).status, 404)
  process.env.VERCEL_TARGET_ENV = 'preview'
  assert.equal((await post(send, '', 'https://different.example.test')).status, 403)
  const text = new Request(origin + '/api/golden-ticket', { method: 'POST', headers: { origin }, body: JSON.stringify(send) })
  assert.equal((await POST(text)).status, 403)
  assert.equal((await post({ ...send, extra: 'x'.repeat(16384) })).status, 400)
  assert.equal((await post({ ...send, accepted: 'true' })).status, 400)
  assert.equal((await post({ ...send, email: 'one@example.org,two@example.org' })).status, 400)
  for (const url of ['https://ywianppupnxduthvyeyb.supabase.co', staging + '.invalid', staging + '/wrong', '']) {
    process.env.BEATFIRST_STAGING_SUPABASE_URL = url
    assert.equal((await post(send)).status, 503)
  }
  process.env.BEATFIRST_STAGING_SUPABASE_URL = staging
  delete process.env.RESEND_API_KEY
  assert.equal((await post(send)).status, 503)
  process.env.RESEND_API_KEY = 'fixture'
  assert.equal(requests.length, 0)
  provider.ok = false
  const failed = await post(send)
  assert.equal(failed.status, 503)
  assert.equal(failed.cookie, '')
  assert.doesNotMatch(JSON.stringify(failed.body), /private provider|@|fixture/)
  assert.equal((await db.query('select id from public.golden_tickets')).rows.length, 0)
  t.mock.timers.setTime(Date.parse(firstDay + 'T00:00:00-08:00') - 1)
  assert.equal((await post(send)).status, 409)
  t.mock.timers.setTime(Date.parse(lastDay + 'T23:59:59-08:00') + 1000)
  for (const action of ['send', 'verify', 'claim']) assert.equal((await post({ ...send, action })).status, 409)
  for (const role of ['anon', 'authenticated']) {
    await db.exec('set role ' + role)
    await assert.rejects(db.exec("select public.golden_ticket('status','test',current_date,'token')"), /permission denied/)
    for (const table of ['golden_ticket_requests', 'golden_tickets']) {
      await assert.rejects(db.exec('select * from public.' + table), /permission denied/)
    }
  }
})

test('codes expire after ten minutes or five failed attempts and sends are throttled per mailbox and network', async t => {
  const { post, code, emails } = await setup(t)
  const { cookie } = await post(send)
  const right = code()
  const wrong = right === '000000' ? '000001' : '000000'
  for (let i = 0; i < 5; i++) {
    assert.equal((await post({ action: 'verify', code: wrong }, cookie)).status, 401)
  }
  assert.equal((await post({ action: 'verify', code: right }, cookie)).status, 401)
  assert.equal((await post({ ...send, email: 'dan.cer@gmail.com' })).status, 429)
  assert.equal(emails.length, 1)
  t.mock.timers.tick(60000)
  const expired = await post(send)
  t.mock.timers.tick(600000)
  assert.equal((await post({ action: 'verify', code: code() }, expired.cookie)).status, 401)
  for (let i = 0; i < 3; i++) {
    assert.equal((await post(send)).status, 200)
    t.mock.timers.tick(60000)
  }
  assert.equal((await post(send)).status, 429)
  for (let i = 0; i < 15; i++) assert.equal((await post({ ...send, email: 'a' + i + '@example.org' })).status, 200)
  assert.equal((await post({ ...send, email: 'different@example.org' })).status, 429)
  assert.equal(emails.length, 20)
})

test('live entry survives a reload and issues seven real tickets with a separate campaign and production mail', async t => {
  const { db, post, emails, code, requests } = await setup(t, true)
  for (const flag of ['BEATFIRST_STAGING_ISOLATION', 'GOLDEN_TICKET_PREVIEW', 'GOLDEN_TICKET_DISABLED']) {
    process.env[flag] = '1'
    assert.equal((await post(send)).status, 404)
    process.env[flag] = ''
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = staging
  assert.equal((await post(send)).status, 503)
  assert.equal(requests.length, 0)
  process.env.NEXT_PUBLIC_SUPABASE_URL = production
  const challenge = await post(send)
  assert.equal(challenge.status, 200)
  assert.doesNotMatch(emails[0].text, /preview/i)
  const pending = await post({ action: 'status' }, challenge.cookie)
  assert.deepEqual(pending.body, { verified: false, pending: true, days: [], today: firstDay })
  const first = await post({ action: 'verify', code: code() }, challenge.cookie)
  assert.equal(first.status, 200)
  assert.deepEqual(first.body.days, [firstDay])
  for (let n = 2; n <= 7; n++) {
    t.mock.timers.tick(86400000)
    for (let i = 0; i < 2; i++) {
      const next = await post({ action: 'claim' }, first.cookie)
      assert.equal(next.status, 200)
      assert.equal(next.body.days.length, n)
    }
  }
  assert.equal(ticketDay(), lastDay)
  t.mock.timers.tick(30000)
  assert.equal((await post({ action: 'claim' }, first.cookie)).status, 409)
  assert.deepEqual((await db.query('select campaign, count(*)::int as n from public.golden_tickets group by campaign')).rows,
    [{ campaign: 'new-year-2027', n: 7 }])
  const dbGate = await db.query("select public.golden_ticket('claim','new-year-2027',(now() at time zone 'America/Los_Angeles')::date,'x') as result")
  assert.deepEqual(dbGate.rows, [{ result: { retry: true } }])
})
