import { randomNickname } from '../../studio/nickname'
import { createChartRound } from '../../studio/round'
import { advanceRound, LEVEL, summarize, tapRound } from '../components/beatfirst-preview/engine'
import { normalizeDisplayName } from '../components/beatfirst-preview/leaderboard-model'
import { identityFromSession, MAX_TAPS } from '../components/beatfirst-preview/progress'
import { phaseAt, required } from './beatfirst-trial'
import charts from './beatfirst-studio-charts.json'

export type StudioProfile = { displayName: string; listed: boolean }
export type StudioAttempt = {
  guestPass?: boolean; id: string; levelId: number; score: number; hits: number; total: number; bestStreak: number; completedAt: string
}
export type StudioProgress = { earned?: number[]; bestScores: Record<string, number>; attemptCount: number; recent: StudioAttempt[] }
export type TieNotice = { id: string; levelId: number; score: number; priorRank: number }
export type StudioRow = { rank: number; userId: string; displayName: string; score: number }
export class StudioConflict extends Error {}

export interface StudioStore {
  progress(userId: string): Promise<StudioProgress>
  notice(userId: string): Promise<TieNotice | null>
  dismiss(userId: string, id: string): Promise<void>
  top(levelId: number): Promise<StudioRow[]>
  profile(userId: string): Promise<StudioProfile | null>
  saveProfile(userId: string, profile: StudioProfile, createOnly?: boolean): Promise<void>
  save(userId: string, attempt: StudioAttempt): Promise<void>
}

const MAX_BYTES = 16 * 1024
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const invalid = 'Send a valid Studio round or display name.'
const changed = 'Your account changed. Please try again.'
const unavailable = 'Studio records are temporarily unavailable. Please try again.'

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  if (!request.body || Number(request.headers.get('content-length')) > MAX_BYTES) throw new Error()
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let bytes = 0, text = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_BYTES) throw new Error()
      text += decoder.decode(value, { stream: true })
    }
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error
  } finally {
    reader.releaseLock()
  }
  const data = JSON.parse(text + decoder.decode())
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error()
  return data
}

// Replay the same 16- or 32-beat chart as the client, using only server-owned timing data.
export function replay(body: Record<string, unknown>): StudioAttempt | null {
  const { id, levelId, taps } = body
  if (body.type !== 'attempt' || Object.keys(body).length !== 4 ||
      typeof id !== 'string' || !uuid.test(id) ||
      typeof levelId !== 'number' || !Number.isInteger(levelId) || levelId < 1 || levelId > charts.length ||
      !Array.isArray(taps) || taps.length > MAX_TAPS) return null

  const { bpm, offsets, beats } = charts[levelId - 1]
  let round = createChartRound(bpm, offsets, beats)
  round.levelId = levelId
  let previous = -LEVEL.windowMs
  for (const time of taps) {
    if (!Number.isFinite(time) || time < previous || time >= round.durationMs) return null
    round = tapRound(round, time).round
    previous = time
  }
  const { score, hits, total, bestStreak } = summarize(advanceRound(round, round.durationMs))
  return { id: id.toLowerCase(), levelId, score, hits, total, bestStreak, completedAt: new Date().toISOString() }
}

async function snapshot(store: StudioStore, level: number, owner: string | null, now:string) {
  const [rows, profile, progress] = await Promise.all([
    store.top(level), owner ? store.profile(owner) : null, owner ? store.progress(owner) : null,
  ])
  // A notice outage must never interrupt playing or saving scores.
  const notice = owner && profile?.listed ? await store.notice(owner).catch(() => null) : null
  return json({
    level, owner, now,
    ...(notice ? {notice:{id:notice.id, levelId:notice.levelId, score:notice.score, priorRank:notice.priorRank}} : {}),
    profile: profile && { displayName: profile.displayName, listed: profile.listed },
    entries: rows.map(({ rank, displayName, score, userId }) => ({ rank, displayName, score, isYou: owner !== null && userId === owner })),
    progress,
  })
}

export function createStudioHandlers(deps: {
  clock?: () => string
  getSession: () => Promise<unknown>
  getStore: () => StudioStore
  isEnabled?: () => boolean
}) {
  async function handle(request: Request, write: boolean) {
    try {
      if (deps.isEnabled?.() === false) return json({ error: 'Not found.' }, 404)
      const now = deps.clock?.() ?? new Date().toISOString()
      const url = new URL(request.url)
      const values = url.searchParams.getAll('level')
      const level = Number(values[0])
      if (values.length !== 1 || !Number.isInteger(level) || level < 1 || level > charts.length || String(level) !== values[0]) {
        return json({ error: `Choose a level from 1 to ${charts.length}.` }, 400)
      }
      const owner = identityFromSession(await deps.getSession())
      const expected = request.headers.get('x-beatfirst-owner')
      if (write && !owner) return json({ error: 'Sign in with a verified Google account to save.' }, 401)
      if ((write || expected !== null) && expected !== owner) return json({ error: changed }, 409)
      if (!write || !owner) return await snapshot(deps.getStore(), level, owner, now)
      if (request.headers.get('origin') !== url.origin) return json({ error: 'Use the same site to save.' }, 403)
      if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') {
        return json({ error: 'Send JSON.' }, 400)
      }
      let body: Record<string, unknown>
      try { body = await readBody(request) } catch { return json({ error: invalid }, 400) }
      if (body.type === 'dismissTie') {
        if (Object.keys(body).length !== 2 || typeof body.id !== 'string' || !uuid.test(body.id)) return json({error:invalid},400)
        const store = deps.getStore()
        await store.dismiss(owner, body.id)
        return await snapshot(store, level, owner, now)
      }
      if (body.type === 'newPlayer') {
        if (Object.keys(body).length !== 2 || typeof body.listed !== 'boolean') return json({ error: invalid }, 400)
        const store = deps.getStore()
        // Never turn a previous private score or an explicit opt-out into a public one.
        // A concurrent edit wins even if it arrives between this check and the insert.
        if (!await store.profile(owner) && (await store.progress(owner)).attemptCount === 0) {
          for (let i = 0; i < 5; i++) {
            try {
              await store.saveProfile(owner, { displayName: randomNickname(), listed: body.listed }, true)
              break
            } catch (error) {
              if (!(error instanceof StudioConflict) || i === 4) throw error
            }
          }
        }
        return await snapshot(store, level, owner, now)
      }
      if (body.type === 'profile') {
        if (Object.keys(body).length !== 3 || typeof body.listed !== 'boolean') return json({ error: invalid }, 400)
        let displayName: string
        try { displayName = normalizeDisplayName(body.displayName) }
        catch (error) { return json({ error: (error as Error).message }, 400) }
        const store = deps.getStore()
        await store.saveProfile(owner, { displayName, listed: body.listed })
        return await snapshot(store, level, owner, now)
      }
      // A guest pass is validated and saved for progress only. Signing in
      // later does not turn that earlier round into a public competition entry.
      const transfer = body.type === 'guestPass'
      const attempt = replay(transfer ? {...body,type:'attempt'} : body)
      if (!attempt || (transfer && attempt.levelId>2)) return json({ error: invalid }, 400)
      if (transfer) attempt.guestPass=true
      const store = deps.getStore()
      if (attempt.levelId > 1) {
        const { bestScores, earned } = await store.progress(owner)
        for (let prior = 1; prior < attempt.levelId; prior++) {
          const minimum = required(prior, phaseAt(now)==='trial' || !!earned?.includes(prior))
          if (!(bestScores[prior] >= minimum)) return json({ error: 'Score '+minimum+' on Level '+prior+' first.' }, 403)
        }
      }
      await store.save(owner, attempt)
      return await snapshot(store, level, owner, now)
    } catch (error) {
      if (error instanceof StudioConflict) return json({ error: 'That public name is taken. Choose another.' }, 409)
      return json({ error: unavailable }, 503)
    }
  }
  return {
    GET: (request: Request) => handle(request, false),
    POST: (request: Request) => handle(request, true),
  }
}
