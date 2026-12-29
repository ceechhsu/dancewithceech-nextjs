import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test, { type TestContext } from 'node:test'
import { PGlite } from '@electric-sql/pglite'

const noon = Date.parse('2027-01-06T12:00:00-08:00')
const midnight = Date.parse('2027-01-07T00:00:00-08:00')
type Winner = { place: number, ticket_id: string, email: string }
type Report = {
  drawnAt: string | null
  entrants: { email: string, days: string[], lastClaimAt: string }[]
  winners: { place: number, email: string, sentAt: string | null }[]
}
type Result = { status: 'early' | 'ready' | 'expired', pending: Winner[] }

async function setup(t: TestContext) {
  t.mock.timers.enable({ apis: ['Date'], now: noon - 1000 })
  const db = new PGlite()
  t.after(() => db.close())
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;')
  for (const migration of ['20261231010000_golden_ticket', '20261231020000_golden_ticket_draw']) {
    await db.exec(await readFile(new URL('../supabase/migrations/' + migration + '.sql', import.meta.url), 'utf8'))
  }
  await db.exec('set role service_role')

  // Insert explicit historical timestamps so eligibility depends on Pacific time, even in a UTC database.
  async function ticket(email: string, day: string, {
    mailbox = email, campaign = 'new-year-2027', claimed = day + 'T12:00:00-08:00',
    verified = claimed as string | null,
  } = {}) {
    const result = await db.query<{ id: string }>(`
      with request as (
        insert into public.golden_ticket_requests (email,mailbox,campaign,network_hash,accepted_at,verified_at)
        values ($1,$2,$3,'test',$4::timestamptz - interval '1 minute',$5) returning id
      )
      insert into public.golden_tickets (request_id,mailbox,campaign,claimed_at,ticket_day)
      select id,$2,$3,$4,$6 from request returning id`, [email, mailbox, campaign, claimed, verified, day])
    return result.rows[0].id
  }
  async function draw() {
    return (await db.query<{ result: Result }>('select public.golden_ticket_draw() as result')).rows[0].result
  }
  async function mark(winner: Winner, id: string) {
    return (await db.query<{ ok: boolean }>('select public.golden_ticket_mark_sent($1,$2,$3) as ok',
      [winner.place, winner.ticket_id, id])).rows[0].ok
  }
  async function order() {
    await db.exec('reset role')
    const { rows } = await db.query<Winner & { mailbox: string, provider_id: string | null, sent: boolean }>(`
      select d.place, d.ticket_id, r.email, r.mailbox, d.provider_id, d.sent_at is not null as sent
      from public.golden_ticket_draw_2027 d
      join public.golden_ticket_requests r on r.id = d.request_id order by d.place`)
    await db.exec('set role service_role')
    return rows
  }
  async function report() {
    return (await db.query<{ result: Report }>('select public.golden_ticket_report() as result')).rows[0].result
  }
  return { db, ticket, draw, mark, order, report }
}

test('early calls cannot draw, and only verified live entries inside the seven Pacific days can win', async t => {
  const { ticket, draw, order } = await setup(t)
  const first = await ticket('first@example.org', '2026-12-30', { claimed: '2026-12-30T08:00:00Z' })
  const last = await ticket('last@example.org', '2027-01-05', { claimed: '2027-01-06T07:59:59.999Z' })
  await ticket('early@example.org', '2026-12-29')
  await ticket('late@example.org', '2027-01-06')
  await ticket('crossed@example.org', '2027-01-05', { claimed: '2027-01-06T08:00:00Z' })
  await ticket('preview@example.org', '2027-01-01', { campaign: 'new-year-2027-preview' })
  await ticket('unverified@example.org', '2027-01-02', { verified: null })
  await ticket('outoforder@example.org', '2027-01-03', { verified: '2027-01-03T13:00:00-08:00' })

  assert.equal((await draw()).status, 'early')
  assert.deepEqual(await order(), [])
  t.mock.timers.setTime(noon)
  const result = await draw()
  assert.equal(result.status, 'ready')
  assert.deepEqual(result.pending.map(w => w.place), [1, 2])
  assert.deepEqual(new Set(result.pending.map(w => w.ticket_id)), new Set([first, last]))
  assert.equal((await order()).length, 2)
})

test('a single saved draw keeps alternates, preserves the chosen address and retries only unsent prizes', async t => {
  const { ticket, draw, order, mark } = await setup(t)
  const addresses = new Map<string, string>()
  for (const [i, day] of ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04', '2027-01-05'].entries()) {
    const address = 'dan.cer+' + i + '@gmail.com'
    addresses.set(await ticket(address, day, { mailbox: 'dancer@gmail.com' }), address)
  }
  for (const name of ['a', 'b', 'c', 'd']) {
    const email = name + '@example.org'
    addresses.set(await ticket(email, '2027-01-02'), email)
  }
  t.mock.timers.setTime(noon)
  const { pending } = await draw()
  const original = await order()
  assert.equal(original.length, 5)
  assert.equal(new Set(original.map(row => row.mailbox)).size, 5)
  for (const row of original) assert.equal(row.email, addresses.get(row.ticket_id))
  assert.deepEqual(pending.map(w => w.place), [1, 2, 3])
  for (const [i, winner] of pending.entries()) {
    assert.equal(winner.ticket_id, original[i].ticket_id)
    assert.equal(winner.email, original[i].email)
  }
  await ticket('backdated@example.org', '2027-01-01')
  assert.deepEqual((await draw()).pending, pending)
  assert.deepEqual(await order(), original)

  assert.equal(await mark({ ...pending[0], ticket_id: pending[1].ticket_id }, 'mismatch'), false)
  assert.equal(await mark(original[3], 'alternate'), false)
  assert.equal(await mark(pending[1], 'second'), true)
  assert.equal(await mark(pending[1], 'second'), true)
  assert.equal(await mark(pending[1], 'replacement'), false)
  assert.deepEqual((await draw()).pending, [pending[0], pending[2]])
  const saved = await order()
  assert.equal(saved[1].provider_id, 'second')
  assert.equal(saved[1].sent, true)
  t.mock.timers.setTime(midnight - 1000)
  assert.equal((await draw()).status, 'ready')
  assert.equal(await mark(pending[0], 'first'), true)
  assert.equal(await mark(pending[2], 'third'), true)
  assert.deepEqual((await draw()).pending, [])
  assert.equal((await order()).filter(row => row.sent).length, 3)
})

test('even an empty draw stays final', async t => {
  const { draw, ticket, order } = await setup(t)
  t.mock.timers.setTime(noon)
  assert.deepEqual((await draw()).pending, [])
  await ticket('backdated@example.org', '2027-01-01')
  assert.deepEqual((await draw()).pending, [])
  assert.deepEqual(await order(), [])
})

test('a first invocation after the deadline cannot initiate a draw', async t => {
  const { draw, ticket, order } = await setup(t)
  await ticket('missed@example.org', '2027-01-01')
  t.mock.timers.setTime(midnight)
  assert.equal((await draw()).status, 'expired')
  assert.deepEqual(await order(), [])
})

test('no pending addresses are returned after midnight Pacific, including on later anniversaries', async t => {
  const { draw, ticket } = await setup(t)
  await ticket('unsent@example.org', '2027-01-02')
  t.mock.timers.setTime(noon)
  assert.equal((await draw()).pending.length, 1)
  for (const at of [midnight, Date.parse('2028-01-06T12:00:00-08:00')]) {
    t.mock.timers.setTime(at)
    const result = await draw()
    assert.equal(result.status, 'expired')
    assert.deepEqual(result.pending, [])
  }
})

test('the owner report groups eligible days by mailbox and shows only prize winners and their notification times', async t => {
  const { ticket, report, draw, mark } = await setup(t)
  const mailbox = 'dancer@gmail.com'
  await ticket('dan.cer+late@gmail.com', '2027-01-05', { mailbox })
  await ticket('dancer@googlemail.com', '2026-12-30', { mailbox })
  await ticket('dancer+middle@gmail.com', '2027-01-02', { mailbox })
  await ticket('preview@example.org', '2027-01-01', { campaign: 'new-year-2027-preview' })
  await ticket('unverified@example.org', '2027-01-01', { verified: null })
  await ticket('late@example.org', '2027-01-06')
  for (const email of ['a@example.org', 'b@example.org', 'c@example.org']) {
    await ticket(email, '2027-01-01')
  }
  const before = await report()
  assert.equal(before.drawnAt, null)
  assert.deepEqual(before.winners, [])
  assert.deepEqual(before.entrants.map(e => e.email), [
    'dan.cer+late@gmail.com', 'a@example.org', 'b@example.org', 'c@example.org',
  ])
  assert.deepEqual(before.entrants[0].days, ['2026-12-30', '2027-01-02', '2027-01-05'])
  assert.equal(Date.parse(before.entrants[0].lastClaimAt), Date.parse('2027-01-05T20:00:00Z'))
  assert.deepEqual(before.entrants.slice(1).map(e => e.days), Array(3).fill(['2027-01-01']))

  t.mock.timers.setTime(noon)
  const { pending } = await draw()
  t.mock.timers.tick(5000)
  assert.equal(await mark(pending[1], 'confirmed'), true)
  const after = await report()
  assert.equal(Date.parse(after.drawnAt!), noon)
  assert.deepEqual(after.entrants, before.entrants)
  assert.equal(after.winners.length, 3)
  for (const [i, winner] of after.winners.entries()) {
    assert.equal(winner.place, i + 1)
    assert.equal(winner.email, pending[i].email)
    if (i === 1) assert.equal(Date.parse(winner.sentAt!), noon + 5000)
    else assert.equal(winner.sentAt, null)
  }
})

test('public and signed-in visitors cannot draw, read the order or mark a winner notified', async t => {
  const { db, ticket, draw, mark, order, report } = await setup(t)
  await ticket('winner@example.org', '2027-01-01')
  t.mock.timers.setTime(noon)
  const [winner] = (await draw()).pending
  for (const role of ['anon', 'authenticated']) {
    await db.exec('set role ' + role)
    await assert.rejects(draw(), /permission denied/)
    await assert.rejects(mark(winner, 'fake'), /permission denied/)
    await assert.rejects(report(), /permission denied/)
    for (const relation of ['golden_ticket_draw_2027', 'golden_ticket_run_2027', 'golden_ticket_eligible_2027']) {
      await assert.rejects(db.query('select * from public.' + relation), /permission denied/)
    }
  }
  assert.equal((await order())[0].sent, false)
})
