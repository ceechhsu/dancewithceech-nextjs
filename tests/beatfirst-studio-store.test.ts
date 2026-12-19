import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import type { StudioAttempt } from '../src/lib/beatfirst-studio-service'

async function database(beforeUpgrade?: (db: PGlite) => Promise<void>) {
  const db = new PGlite()
  await db.exec('create role anon; create role authenticated; create role service_role bypassrls;')
  // Apply in isolation to catch any unintended dependencies on other games.
  const file = new URL('../supabase/migrations/20261213012235_beatfirst_studio.sql', import.meta.url)
  await db.exec(await readFile(file, 'utf8'))
  if (beforeUpgrade) {
    await db.exec('set role service_role')
    await beforeUpgrade(db)
    await db.exec('reset role')
  }
  const endurance = new URL('../supabase/migrations/20261213235553_beatfirst_studio_endurance.sql', import.meta.url)
  await db.exec(await readFile(endurance, 'utf8'))
  const podium = new URL('../supabase/migrations/20261219231800_beatfirst_studio_podium.sql', import.meta.url)
  await db.exec(await readFile(podium, 'utf8'))
  await db.exec('set role service_role')
  return db
}

const profile = (db: PGlite, user: string, name: string, listed = true) => db.query(
  `insert into public.beatfirst_studio_profiles (user_id, display_name, listed) values ($1, $2, $3)
  on conflict (user_id) do update set display_name = excluded.display_name, listed = excluded.listed`,
  [user, name, listed])
const attempt = (db: PGlite, user: string, score: number, level = 1, id = randomUUID(), saved = '2026-12-01') =>
  db.query(`insert into public.beatfirst_studio_attempts
    (user_id, attempt_id, level_id, score, hits, total, best_streak, completed_at, saved_at)
    values ($1, $2, $3, $4, 15, 16, 9, $5, $5) on conflict (user_id, attempt_id) do nothing`,
  [user, id, level, score, saved])
const progress = async (db: PGlite, user: string) => (await db.query<{
  best_scores: Record<string, number>; attempt_count: number; recent: StudioAttempt[]
}>('select * from public.beatfirst_studio_progress($1)', [user])).rows[0]
const top = async (db: PGlite, level = 1) => (await db.query<{
  user_id: string; display_name: string; rank: number; score: number
}>('select * from public.beatfirst_studio_top_ten($1)', [level])).rows

test('isolated progress keeps the original score per owner and UUID, total count, bests and five recent rounds', async t => {
  const db = await database()
  t.after(() => db.close())
  const id = randomUUID()
  assert.deepEqual(await progress(db, 'a'), { best_scores: {}, attempt_count: 0, recent: [] })
  await attempt(db, 'a', 92, 12, id, '2026-12-02')
  await attempt(db, 'a', 100, 1, id, '2026-12-03')
  await attempt(db, 'b', 78, 1, id)
  assert.deepEqual((await progress(db, 'b')).best_scores, { 1: 78 })
  // More than one PostgREST page, backfilled after the latest completion.
  await db.exec(`insert into public.beatfirst_studio_attempts
    (user_id, attempt_id, level_id, score, hits, total, best_streak, completed_at)
    select 'a', md5(n::text)::uuid, 1, case when n = 1 then 100 else 81 end, 16, 16, 16,
      timestamptz '2026-12-01 00:00:00+00' + interval '1 second' * n from generate_series(1, 1001) n`)
  const summary = await progress(db, 'a')
  assert.deepEqual(summary.best_scores, { 1: 100, 12: 92 })
  assert.equal(summary.attempt_count, 1002)
  assert.equal(summary.recent.length, 5)
  assert.deepEqual({ ...summary.recent[0], completedAt: new Date(summary.recent[0].completedAt).toISOString() }, {
    id, levelId: 12, score: 92, hits: 15, total: 16, bestStreak: 9, completedAt: '2026-12-02T00:00:00.000Z',
  })
  assert.deepEqual(summary.recent.slice(1).map(r => Date.parse(r.completedAt) - Date.UTC(2026, 11, 1)),
    [1001000, 1000000, 999000, 998000])
  assert.deepEqual(await top(db), [])
})

test('listed names appear once per level, latest matching personal best wins ties, and hiding or renaming takes immediate effect', async t => {
  const db = await database()
  t.after(() => db.close())
  await attempt(db, 'a', 100, 1, randomUUID(), '2026-12-02')
  await attempt(db, 'a', 90)
  await attempt(db, 'a', 77, 12)
  await attempt(db, 'b', 100)
  await attempt(db, 'c', 93)
  await attempt(db, 'private', 100)
  await db.exec("insert into public.beatfirst_studio_profiles (user_id, display_name) values ('private', 'Hidden')")
  assert.deepEqual(await top(db), [])
  await profile(db, 'a', 'Alpha')
  await profile(db, 'b', 'Bravo')
  await profile(db, 'c', 'Charly')
  assert.deepEqual(await top(db), [
    { rank: 1, user_id: 'a', display_name: 'Alpha', score: 100 },
    { rank: 2, user_id: 'b', display_name: 'Bravo', score: 100 },
    { rank: 3, user_id: 'c', display_name: 'Charly', score: 93 },
  ])
  assert.deepEqual(await top(db, 12), [{ rank: 1, user_id: 'a', display_name: 'Alpha', score: 77 }])
  await profile(db, 'a', 'Alpha', false)
  assert.deepEqual(await top(db, 12), [])
  await assert.rejects(profile(db, 'd', 'ALPHA'), /duplicate key/)
  await profile(db, 'a', 'Dancing Bee')
  assert.equal((await top(db, 12))[0].display_name, 'Dancing Bee')
  await profile(db, 'd', 'ALPHA')
  for (let i = 0; i < 12; i++) {
    const user = 'player-' + String(i).padStart(2, '0')
    await profile(db, user, user)
    await attempt(db, user, 99, 2)
  }
  const rows = await top(db, 2)
  assert.equal(rows.length, 10)
  assert(rows.every((r,i) => r.rank === i+1))
  assert.equal(rows[9].user_id, 'player-09')
})

test('endurance upgrade preserves old rounds and rankings, with separate scores for 32-beat charts', async t => {
  const db = await database(async old => {
    await profile(old, 'a', 'Alpha')
    await attempt(old, 'a', 95, 12)
    await assert.rejects(attempt(old, 'a', 100, 13), /level_id_check/)
  })
  t.after(() => db.close())
  const perfect = (level: number, total: number) => db.query(
    `insert into public.beatfirst_studio_attempts
       (user_id, attempt_id, level_id, score, hits, total, best_streak, completed_at)
     values ('a', $1, $2, 100, $3, $3, $3, now())`, [randomUUID(), level, total])
  await perfect(13, 32)
  await perfect(18, 48)
  await perfect(24, 40)
  const summary = await progress(db, 'a')
  assert.deepEqual(summary.best_scores, { 12: 95, 13: 100, 18: 100, 24: 100 })
  assert.equal(summary.attempt_count, 4)
  assert.equal(summary.recent.find(r => r.levelId === 18)?.bestStreak, 48)
  assert.deepEqual(await top(db, 12), [{ rank: 1, user_id: 'a', display_name: 'Alpha', score: 95 }])
  assert.deepEqual(await top(db, 24), [{ rank: 1, user_id: 'a', display_name: 'Alpha', score: 100 }])
  await assert.rejects(perfect(12, 33), /total_check/)
  await assert.rejects(perfect(24, 65), /total_check/)
  await assert.rejects(perfect(13, 0), /total_check/)
})

test('Studio has RLS, invoker-only queries, restricted grants and append-only valid rounds', async t => {
  const db = await database()
  t.after(() => db.close())
  const tables = await db.query<{ relrowsecurity: boolean }>(
    "select relrowsecurity from pg_class where relname in ('beatfirst_studio_profiles', 'beatfirst_studio_attempts')")
  assert.deepEqual(tables.rows.map(r => r.relrowsecurity), [true, true])
  const functions = await db.query<{ prosecdef: boolean; proconfig: string[] }>(
    "select prosecdef, proconfig from pg_proc where proname in ('beatfirst_studio_progress', 'beatfirst_studio_top_ten')")
  assert.equal(functions.rows.length, 2)
  assert(functions.rows.every(f => !f.prosecdef && f.proconfig.some(s => s.startsWith('search_path='))))
  for (const level of [0, 25]) await assert.rejects(attempt(db, 'a', 80, level), /check constraint/)
  for (const score of [-1, 101]) await assert.rejects(attempt(db, 'a', score), /check constraint/)
  for (const name of ['ab', 'a@b.com', 'a'.repeat(21), 'Two  Spaces', '<tag>'])
    await assert.rejects(profile(db, 'a', name), /check constraint/)
  await assert.rejects(db.exec('update public.beatfirst_studio_attempts set score = 100'), /permission denied/)
  for (const table of ['beatfirst_studio_profiles', 'beatfirst_studio_attempts']) {
    await assert.rejects(db.exec('delete from public.' + table), /permission denied/)
    await assert.rejects(db.exec('truncate public.' + table), /permission denied/)
  }
  for (const role of ['anon', 'authenticated']) {
    await db.exec('set role ' + role)
    await assert.rejects(top(db), /permission denied/)
    await assert.rejects(db.exec('select * from public.beatfirst_studio_ties'), /permission denied/)
    await assert.rejects(db.exec('select * from public.beatfirst_studio_places(1,null,null)'), /permission denied/)
    await assert.rejects(progress(db, 'a'), /permission denied/)
    await assert.rejects(profile(db, 'a', 'Intruder'), /permission denied/)
    await assert.rejects(attempt(db, 'a', 100), /permission denied/)
    await assert.rejects(db.exec('select * from public.beatfirst_studio_profiles'), /permission denied/)
    await assert.rejects(db.exec('select * from public.beatfirst_studio_attempts'), /permission denied/)
  }
})

// The adapter imports server-only. Keep that boundary in place and run it
// under React's server condition with a stub transport, never a real project.
function checkStore(code: string) {
  execFileSync(process.execPath, ['--conditions=react-server', '--import', 'tsx', '--input-type=module', '--eval', `
    import assert from 'node:assert/strict'
    import { createClient } from '@supabase/supabase-js'
    import stores from './src/lib/beatfirst-studio-store.ts'
    import service from './src/lib/beatfirst-studio-service.ts'
    const { createStudioStore, resolveStudioDatabaseConfig: config } = stores
    const adapter = fetch => createStudioStore(createClient('https://example.test', 'local-test-only', {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch }
    }))
    ${code}
  `], { cwd: new URL('..', import.meta.url), stdio: 'pipe' })
}

test('preview and local never use production credentials, and production needs explicit Studio configuration', () => {
  checkStore(`
    const production = { VERCEL_ENV: 'production', BEATFIRST_STUDIO_ENABLED: '1',
      BEATFIRST_SUPABASE_URL: 'https://production.example.test', BEATFIRST_SUPABASE_SERVICE_ROLE_KEY: 'prod-key' }
    const preview = { ...production, VERCEL_ENV: 'preview', BEATFIRST_STAGING_SUPABASE_URL: 'https://stage.example.test',
      BEATFIRST_STAGING_SUPABASE_SERVICE_ROLE_KEY: 'test-key' }
    const live = { VERCEL_ENV:'production', BEATFIRST_STUDIO_ENABLED:'1',
      ATTENDANCE_SUPABASE_URL:'https://ywianppupnxduthvyeyb.supabase.co', ATTENDANCE_SUPABASE_SERVICE_ROLE_KEY:'shared' }
    assert.deepEqual(config(live), {url:live.ATTENDANCE_SUPABASE_URL,key:'shared'})
    assert.throws(()=>config({...live,VERCEL_ENV:'preview'}))
    assert.throws(()=>config({...live,BEATFIRST_STUDIO_ENABLED:'0'}))
    assert.deepEqual(config(preview), { url: 'https://stage.example.test', key: 'test-key' })
    assert.deepEqual(config(production), { url: 'https://production.example.test', key: 'prod-key' })
    for (const env of [
      { ...production, VERCEL_ENV: 'preview' }, { ...production, VERCEL_ENV: undefined },
      { ...preview, VERCEL_TARGET_ENV: 'production' }, { ...production, BEATFIRST_STAGING_ISOLATION: '1' },
      { ...production, BEATFIRST_STUDIO_ENABLED: undefined }, { ...preview, BEATFIRST_STAGING_SUPABASE_SERVICE_ROLE_KEY: '' },
      { ...preview, BEATFIRST_STAGING_SUPABASE_URL: production.BEATFIRST_SUPABASE_URL },
      { ...preview, BEATFIRST_STAGING_SUPABASE_URL: 'http://stage.example.test' },
      { ...production, BEATFIRST_SUPABASE_SERVICE_ROLE_KEY: undefined, SUPABASE_SERVICE_ROLE_KEY: 'generic' },
      { VERCEL_ENV: 'production', BEATFIRST_STUDIO_ENABLED: '1', ATTENDANCE_SUPABASE_URL: 'https://other.example.test',
        ATTENDANCE_SUPABASE_SERVICE_ROLE_KEY: 'attendance' },
    ]) assert.throws(() => config(env))
  `)
})

test('the adapter scopes all five operations and only typed nickname conflicts escape redaction', () => {
  checkStore(`
    const calls = []
    const responses = [
      { best_scores: { '1': 96 }, attempt_count: 9, recent: [] },
      [{ user_id: 'a', display_name: 'Dancer', score: 96, rank: 1 }],
      [], [{ display_name: 'Dancer', listed: true }],
    ]
    const store = adapter(async (input, init) => {
      const url = new URL(String(input))
      calls.push({ path: url.pathname, query: Object.fromEntries(url.searchParams), body: init.body && JSON.parse(init.body),
        prefer: new Headers(init.headers).get('prefer') })
      return responses.length ? Response.json(responses.shift()) : new Response(null, { status: 201 })
    })
    const profile = { displayName: 'Dancer', listed: true }
    const attempt = { id: 'e843d530-ff69-4d56-a56d-2e26fa3dd436', levelId: 1, score: 96, hits: 16, total: 16,
      bestStreak: 16, completedAt: '2026-12-01T00:00:00.000Z' }
    assert.deepEqual(await store.progress('a'), { bestScores: { '1': 96 }, attemptCount: 9, recent: [] })
    assert.deepEqual(await store.top(1), [{ userId: 'a', displayName: 'Dancer', score: 96, rank: 1 }])
    assert.equal(await store.profile('a'), null)
    assert.deepEqual(await store.profile('a'), profile)
    await store.saveProfile('a', profile)
    await store.save('a', attempt)
    assert.deepEqual(calls.map(r => r.path), ['rpc/beatfirst_studio_progress', 'rpc/beatfirst_studio_top_ten',
      'beatfirst_studio_profiles', 'beatfirst_studio_profiles', 'beatfirst_studio_profiles',
      'beatfirst_studio_attempts'].map(path => '/rest/v1/' + path))
    assert.deepEqual(calls[0].body, { p_user_id: 'a' })
    assert.deepEqual(calls[1].body, { p_level_id: 1 })
    assert.deepEqual(calls[2].query, { user_id: 'eq.a', select: 'display_name,listed' })
    assert.equal(calls[4].query.on_conflict, 'user_id')
    assert.match(calls[4].prefer, /resolution=merge-duplicates/)
    assert.deepEqual(calls[4].body, { user_id: 'a', display_name: 'Dancer', listed: true })
    assert.equal(calls[5].query.on_conflict, 'user_id,attempt_id')
    assert.match(calls[5].prefer, /resolution=ignore-duplicates/)
    assert.deepEqual(calls[5].body, { user_id: 'a', attempt_id: attempt.id, level_id: 1, score: 96, hits: 16,
      total: 16, best_streak: 16, completed_at: attempt.completedAt })
    let code = '23505'
    const failed = adapter(async () => Response.json({ code, message: 'PRIVATE_DETAIL' }, { status: 409 }))
    await assert.rejects(failed.saveProfile('a', profile), service.StudioConflict)
    code = 'XX000'
    for (const call of [failed.progress('a'), failed.top(1), failed.profile('a'), failed.saveProfile('a', profile),
      failed.save('a', attempt)]) await assert.rejects(call, e => e instanceof Error && !e.message.includes('PRIVATE_DETAIL'))
  `)
})

test('a newer matching best takes the crown, only displaced tied players get notices, and retries change nothing', async t => {
  const db = await database()
  t.after(() => db.close())
  const notices = async () => (await db.query('select user_id,level_id,score,prior_rank from public.beatfirst_studio_ties order by user_id')).rows
  for (const id of ['aaa','bbb','ccc']) await profile(db,id,id)
  const first = randomUUID()
  await attempt(db,'aaa',100,1,first)
  await attempt(db,'bbb',100,1,randomUUID(),'2026-12-02')
  await attempt(db,'aaa',90,1,randomUUID(),'2026-12-03')
  await attempt(db,'aaa',100,1,first,'2026-12-04')
  assert.equal((await top(db))[0].user_id,'bbb')
  assert.deepEqual(await notices(),[{user_id:'aaa',level_id:1,score:100,prior_rank:1}])
  await attempt(db,'aaa',100,1,randomUUID(),'2026-12-05')
  assert.equal((await top(db))[0].user_id,'aaa')
  assert.deepEqual(await notices(),[{user_id:'bbb',level_id:1,score:100,prior_rank:1}])
  await attempt(db,'ccc',99,1,randomUUID(),'2026-12-06')
  await attempt(db,'ccc',100,1,randomUUID(),'2026-12-07')
  assert.deepEqual(await notices(),[{user_id:'aaa',level_id:1,score:100,prior_rank:1},{user_id:'bbb',level_id:1,score:100,prior_rank:2}])
  await profile(db,'bbb','bbb',false)
  assert.deepEqual(await notices(),[{user_id:'aaa',level_id:1,score:100,prior_rank:1}])
  assert.deepEqual((await progress(db,'bbb')).best_scores,{'1':100})
  await attempt(db,'aaa',80,2)
  await attempt(db,'ccc',95,2)
  assert.equal((await notices()).length,1)
})

test('guest passes stay private for a listed account even after opting out and in again', async t => {
  const db=await database()
  t.after(()=>db.close())
  await profile(db,'a','Alpha')
  await db.exec(`insert into public.beatfirst_studio_attempts
    (user_id,attempt_id,level_id,score,hits,total,best_streak,completed_at,guest_pass)
    values ('a',gen_random_uuid(),1,100,16,16,16,now(),true)`)
  assert.deepEqual((await progress(db,'a')).best_scores,{'1':100})
  assert.deepEqual(await top(db),[])
  await profile(db,'a','Alpha',false)
  await profile(db,'a','Alpha',true)
  await attempt(db,'a',91)
  assert.deepEqual((await top(db)).map(row=>row.score),[91])
  assert.deepEqual((await db.query('select * from public.beatfirst_studio_ties')).rows,[])
})
