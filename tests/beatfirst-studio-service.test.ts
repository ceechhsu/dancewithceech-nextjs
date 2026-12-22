import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import charts from '../src/lib/beatfirst-studio-charts.json'
import {
  createStudioHandlers, StudioConflict, type StudioAttempt, type StudioProfile, type StudioStore,
} from '../src/lib/beatfirst-studio-service'

const origin = 'https://studio.example.test'
const endpoint = origin + '/api/beatfirst/studio'
const owner = 'google:player'
const session = { user: { googleSub: 'player', googleEmailVerified: true } }
const profile = { type: 'profile', displayName: '  Disco   Star ', listed: true }

function round(levelId = 1) {
  const { bpm, offsets } = charts[levelId - 1]
  return { type: 'attempt', id: randomUUID(), levelId, taps: offsets.map(offset => offset * (60_000 / bpm)) }
}

function post(body: unknown, level = 1) {
  return new Request(endpoint + '?level=' + level, {
    method: 'POST',
    headers: { origin, 'content-type': 'application/json; charset=utf-8', 'x-beatfirst-owner': owner },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

function setup(authSession: unknown = session, enabled = true, now = '2026-12-18T18:00:00.000Z') {
  const recent: StudioAttempt[] = []
  const bestScores: Record<string, number> = {}
  const levels: number[] = []
  const users: string[] = []
  let savedProfile: StudioProfile | null = null
  let loads = 0
  const store: StudioStore = {
    async notice() { return null },
    async dismiss() {},
    async top(level) {
      levels.push(level)
      return [
        { rank: 1, userId: owner, displayName: 'Dancer', score: 100, private: 'hidden' },
        { rank: 1, userId: 'google:other', displayName: 'Disco', score: 100 },
      ]
    },
    async profile(user) { users.push(user); return savedProfile },
    async saveProfile(user, value) { users.push(user); savedProfile = value },
    async progress(user) { users.push(user); return { bestScores, attemptCount: recent.length, recent } },
    async save(user, attempt) {
      users.push(user)
      if (recent.some(item => item.id === attempt.id)) return
      recent.unshift(attempt)
      bestScores[attempt.levelId] = Math.max(bestScores[attempt.levelId] ?? 0, attempt.score)
    },
  }
  const handlers = createStudioHandlers({
    clock: () => now,
    isEnabled: () => enabled,
    getSession: async () => authSession,
    getStore: () => { loads++; return store },
  })
  return { ...handlers, store, recent, bestScores, users, levels, loads: () => loads }
}

test('guest and unverified sessions see only public entries and cannot write', async () => {
  for (const auth of [null, { user: { googleSub: 'player', googleEmailVerified: false } }]) {
    const { GET, POST, users, levels } = setup(auth)
    const response = await GET(new Request(endpoint + '?level=24&userId=google:player'))
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    assert.deepEqual(await response.json(), {
      now: '2026-12-18T18:00:00.000Z', level: 24, owner: null, progress: null, profile: null,
      passMarks: [70,75,80,80,85,85,90,90,...Array(16).fill(95)],
      entries: [
        { rank: 1, displayName: 'Dancer', score: 100, isYou: false },
        { rank: 1, displayName: 'Disco', score: 100, isYou: false },
      ],
    })
    for (const level of [1,2,12,13,24]) assert.equal((await POST(post(round(level),level))).status, 401)
    assert.equal((await POST(post(profile))).status, 401)
    assert.deepEqual(users, [])
    assert.deepEqual(levels, [24])
  }
})

test('the owner sees their own records and marker without receiving other players’ IDs', async () => {
  const { GET, users } = setup()
  const response = await GET(new Request(endpoint + '?level=2', { headers: { 'x-beatfirst-owner': owner } }))
  const data = await response.json()
  assert.equal(data.owner, owner)
  assert.deepEqual(data.progress, { bestScores: {}, attemptCount: 0, recent: [] })
  assert.equal(data.entries[0].isYou, true)
  assert.equal(data.entries[1].isYou, false)
  assert.doesNotMatch(JSON.stringify(data), /google:other|private|userId/)
  assert.deepEqual(users, [owner, owner])
})

test('disabled Studio, stale accounts, missing owner, foreign origin and non-JSON never reach the store', async () => {
  const disabled = setup(session, false)
  assert.equal((await disabled.GET(new Request(endpoint + '?level=1'))).status, 404)
  assert.equal((await disabled.POST(post(round()))).status, 404)
  assert.equal(disabled.loads(), 0)
  const { GET, POST, loads } = setup()
  const stale = new Request(endpoint + '?level=1', { headers: { 'x-beatfirst-owner': 'google:old' } })
  assert.equal((await GET(stale)).status, 409)
  for (const [name, value, expected] of [
    ['origin', null, 403], ['origin', 'https://other.example.test', 403],
    ['x-beatfirst-owner', null, 409], ['x-beatfirst-owner', 'google:other', 409],
    ['content-type', 'text/plain', 400],
  ] as const) {
    const request = post(profile)
    if (value === null) request.headers.delete(name)
    else request.headers.set(name, value)
    assert.equal((await POST(request)).status, expected)
  }
  assert.equal(loads(), 0)
})

test('only valid Studio levels, exact payload fields, finite ordered taps and bounded requests are accepted', async () => {
  const { GET, POST, loads } = setup()
  for (const query of ['', '?level=0', '?level=25', '?level=1.5', '?level=01', '?level=1&level=2']) {
    assert.equal((await GET(new Request(endpoint + query))).status, 400)
  }
  const item = round()
  const duration = 16 * (60_000 / charts[0].bpm)
  for (const body of [
    '{bad', 'null', '[]', ' '.repeat(17_000) + JSON.stringify(item), { ...item, id: 'bad' },
    { ...item, levelId: '1' }, { ...item, levelId: 0 }, { ...item, levelId: 25 }, { ...item, levelId: 1.5 },
    { ...item, levelId: 13, beats: 16 }, { ...item, levelId: 13, taps: [2 * duration] },
    { ...item, score: 100 }, { ...item, completedAt: new Date().toISOString() }, { ...item, userId: 'other' },
    JSON.stringify({ ...item, taps: [0] }).replace('[0]', '[1e309]'),
    ...[null, {}, [null], ['0'], [-181], [duration], [1, 0], Array(251).fill(0)].map(taps => ({ ...item, taps })),
    { ...profile, listed: 1 }, { ...profile, displayName: 'a@b.test' }, { ...profile, email: 'a@b.test' },
  ]) assert.equal((await POST(post(body))).status, 400)
  assert.equal(loads(), 0)
})

test('the server replays all 24 charts including rests and half-beats, with its own timestamp', async () => {
  const { POST, levels, users } = setup()
  assert.equal(charts.length, 24)
  for (let level = 1; level <= charts.length; level++) {
    assert.equal(charts[level - 1].beats, level <= 12 ? 16 : 32)
    const item = round(level)
    const before = Date.now()
    const response = await POST(post(item, level))
    assert.equal(response.status, 200)
    const { progress } = await response.json()
    const { completedAt, ...attempt } = progress.recent[0]
    const total = item.taps.length
    assert.deepEqual(attempt, { id: item.id, levelId: level, hits: total, total, bestStreak: total, score: 100 })
    assert.ok(Date.parse(completedAt) >= before && Date.parse(completedAt) <= Date.now())
    assert.equal(progress.attemptCount, level)
    assert.equal(progress.bestScores[level], 100)
    assert.equal(levels.at(-1), level)
  }
  assert.ok(users.every(user => user === owner))
})

test('existing passes unlock endurance, but playing just the original 16 beats cannot advance', async () => {
  const { POST, bestScores, recent } = setup()
  for (let level = 1; level <= 11; level++) bestScores[level] = 95
  bestScores[12] = 94
  const half = { ...round(13), taps: round(1).taps }
  assert.equal((await POST(post(half, 13))).status, 403)
  bestScores[12] = 95
  assert.equal((await POST(post(half, 13))).status, 200)
  assert.equal(recent[0].total, 32)
  assert.equal(recent[0].hits, 16)
  assert.equal(bestScores[13], 50)
  assert.equal((await POST(post(round(14), 14))).status, 403)
  assert.equal((await POST(post(round(13), 13))).status, 200)
  assert.equal((await POST(post(round(14), 14))).status, 200)
  assert.equal(bestScores[1], 95)
  assert.equal(bestScores[13], 100)
})

test('the minimum is required on every preceding level, including when a higher score exists after a gap', async () => {
  const { POST, bestScores, recent } = setup()
  const miss = round()
  miss.taps.splice(11)
  assert.equal((await POST(post(miss))).status, 200)
  assert.equal(bestScores[1], 69)
  assert.equal((await POST(post(round(2), 2))).status, 403)
  bestScores[2] = 100
  assert.equal((await POST(post(round(3), 3))).status, 403)
  assert.equal(recent.length, 1)
  bestScores[1] = 70
  assert.equal((await POST(post(round(3), 3))).status, 200)
})

test('duplicates, early taps and misses affect scoring and UUID retries return the persisted result', async () => {
  const { POST, recent } = setup()
  const item = round()
  item.taps[0] = -180
  item.taps.splice(1, 0, -180)
  item.taps.pop()
  const result = await POST(post({ ...item, id: item.id.toUpperCase() }))
  assert.equal(result.status, 200)
  assert.equal(recent[0].id, item.id)
  assert.equal(recent[0].score, Math.round((40 + 14 * 100) / 17))
  assert.equal(recent[0].hits, 15)
  assert.equal(recent[0].bestStreak, 14)
  const retry = await POST(post({ ...item, taps: [] }))
  assert.deepEqual((await retry.json()).progress.recent, recent)
  assert.equal(recent.length, 1)
})

test('joining and hiding are explicit, conflicts and backend failures omit internal details', async () => {
  const { POST, GET, store } = setup()
  for (const listed of [true, false]) {
    const response = await POST(post({ ...profile, listed }))
    assert.deepEqual((await response.json()).profile, { displayName: 'Disco Star', listed })
  }
  store.saveProfile = async () => { throw new StudioConflict('internal detail') }
  const conflict = await POST(post(profile))
  assert.equal(conflict.status, 409)
  assert.doesNotMatch(await conflict.text(), /internal/)
  store.top = async () => { throw new Error('internal detail') }
  for (const response of [await GET(new Request(endpoint + '?level=1')), await POST(post(round()))]) {
    assert.equal(response.status, 503)
    assert.doesNotMatch(await response.text(), /internal/)
  }
})

test('server and public marks agree at every boundary during and after the guest trial',async()=>{
  const trial=setup(session,true,'2026-12-27T08:00:00.000Z')
  const after=setup(session,true,'2027-01-10T08:00:00.000Z')
  const marks=[70,75,80,80,85,85,90,90,...Array(16).fill(95)]
  const data=await (await trial.GET(new Request(endpoint+'?level=1'))).json()
  assert.deepEqual(data.passMarks,marks)
  for(let level=1;level<24;level++) {
    const limit=marks[level-1]
    trial.bestScores[level]=limit-1
    assert.equal((await trial.POST(post(round(level+1)))).status,403)
    trial.bestScores[level]=limit
    assert.equal((await trial.POST(post(round(level+1)))).status,200)
  }
  after.bestScores[1]=69
  assert.equal((await after.POST(post(round(2)))).status,403)
  after.bestScores[1]=70
  assert.equal((await after.POST(post(round(2)))).status,200)
})

test('only a new player can receive a default nickname and their choice survives retries', async () => {
  for (const listed of [true, false]) {
    const { POST, store } = setup()
    const save = store.saveProfile
    let tries = 0
    store.saveProfile = async (user, value, createOnly) => {
      assert.equal(createOnly, true)
      if (!tries++) throw new StudioConflict()
      await save(user, value)
    }
    const first = await (await POST(post({ type:'newPlayer', listed }))).json()
    assert.match(first.profile.displayName, /^[A-Za-z]{4,18}[0-9]{2}$/)
    assert.equal(first.profile.listed, listed)
    assert.equal(tries, 2)
    const second = await (await POST(post({ type:'newPlayer', listed:!listed }))).json()
    assert.deepEqual(second.profile, first.profile)
    assert.equal(tries, 2)
  }
})

test('default enrollment never publishes previously private scores or changes a chosen nickname', async () => {
  const { POST } = setup()
  await POST(post(round()))
  const init = { type:'newPlayer', listed:true }
  assert.equal((await (await POST(post(init))).json()).profile, null)
  await POST(post({ ...profile, listed:false }))
  assert.deepEqual((await (await POST(post(init))).json()).profile, {displayName:'Disco Star',listed:false})
  assert.equal((await POST(post({...init, displayName:'Someone'}))).status,400)
  assert.equal((await POST(post({...init, listed:'true'}))).status,400)
  assert.equal((await setup(null).POST(post(init))).status,401)
})

test('notices and dismissals are scoped to the verified listed player', async () => {
  const {store,POST,GET}=setup()
  const notice={id:randomUUID(),levelId:2,priorRank:10,score:98}
  const read=async()=> (await GET(new Request(endpoint+'?level=1'))).json()
  let count=0
  store.notice=async user=>{assert.equal(user,owner);count++;return {...notice,userId:'private'}}
  store.dismiss=async (user,id)=>{assert.equal(user,owner);assert.equal(id,notice.id);store.notice=async()=>null}
  assert.equal((await read()).notice,undefined)
  assert.equal(count,0)
  await POST(post(profile))
  assert.deepEqual((await read()).notice,notice)
  const dismiss={type:'dismissTie',id:notice.id}
  assert.equal((await POST(post({...dismiss,userId:'other'}))).status,400)
  assert.equal((await setup(null).POST(post(dismiss))).status,401)
  assert.equal((await (await POST(post(dismiss))).json()).notice,undefined)
})

test('guest pass transfer needs verified sign-in and marks the round private', async () => {
  const transfer={...round(),type:'guestPass'}
  const {POST,recent}=setup()
  assert.equal((await setup(null).POST(post(transfer))).status,401)
  assert.equal((await POST(post(transfer))).status,200)
  assert.equal(recent[0].guestPass,true)
  assert.equal((await POST(post({...round(3),type:'guestPass'}))).status,400)
  assert.equal((await POST(post(round()))).status,200)
  assert.equal(recent[0].guestPass,undefined)
})
