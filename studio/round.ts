import { createRound, type Round } from '../src/components/beatfirst-preview/engine'

export const ROUND_BEATS = 16
export const COLUMNS = 8
export function roundBeats(round:Round) {
  return round.beatCount ?? ROUND_BEATS
}

export function createStudioRound(bpm: number, offsets:readonly number[]=[0,1,2,3]): Round {
  return createChartRound(bpm, Array.from({length:ROUND_BEATS/4},(_,bar)=>offsets.map(p=>p+4*bar)).flat())
}

export function createChartRound(bpm: number, offsets:readonly number[], beats:number=ROUND_BEATS): Round {
  if (!Number.isFinite(bpm) || bpm <= 0) throw new RangeError('Choose a positive tempo')
  if (beats !== ROUND_BEATS && beats !== 2*ROUND_BEATS) throw new RangeError('Invalid round length')
  const interval = 60_000 / bpm
  return {
    ...createRound(),
    beatCount: beats,
    durationMs: beats * interval,
    notes: offsets.map(offset=>({
      atMs: offset*interval, status: 'pending' as const, points: 0, lane: 0 as const,
    })),
  }
}

// Each row is one real foot contact through the lead-up to the next one.
// The idle atlas is a smaller groove. An early tap must not cut the previous
// step short, and a late one rejoins at the current phase of that same step.
export function activeNote(round:Round,time:number) {
  let i=round.notes.length-1
  while (i>=0 && round.notes[i].atMs>time+1e-6) i--
  return i
}
export function dancerFrame(round: Round, elapsedMs: number, demo=false) {
  if (elapsedMs < 0 || !Number.isFinite(elapsedMs)) return { row: 0, column: 0, pose: 'groove' } as const
  const beats = roundBeats(round)
  if (elapsedMs >= round.durationMs) return { row: beats - 1, column: 2, pose: 'groove' } as const
  const position = elapsedMs / (round.durationMs / beats)
  const row = Math.min(beats - 1, Math.floor(position + 1e-9))
  const column = Math.max(0, Math.min(COLUMNS - 1, Math.floor((position - row) * COLUMNS + 1e-8)))
  const note=round.notes[activeNote(round,elapsedMs)]
  // An unplayed downbeat is a written rest. Continue the previous motion,
  // never invent a missed target or start the next accent early.
  if (!note || note.atMs + 1e-6 < row * (round.durationMs/beats)) {
    return {row,column,pose:'rest'} as const
  }
  const status = demo ? 'hit' : note.status
  if (status === 'hit') return { row, column, pose: 'accent' } as const
  return { row, column: Math.min(2, column), pose: status === 'miss' ? 'recovery' : 'groove' } as const
}
