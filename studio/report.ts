import type { Round } from '../src/components/beatfirst-preview/engine'
import { roundBeats } from './round'

export type Timing = 'perfect' | 'early' | 'late' | 'miss' | 'rest'
type Slot = { timing: Timing, offsetMs?: number }
type Totals = Record<Exclude<Timing, 'rest'>, number>

function coach(slots: Slot[], totals: Totals, extras: number) {
  const errors = totals.miss + totals.early + totals.late
  if (!errors && !extras) return 'Perfect timing! You landed every tap. Keep that groove going!'
  if (totals.miss && totals.perfect + totals.early + totals.late === 0) {
    const first = slots.findIndex(slot => slot.timing === 'miss')
    return `Start with beat ${first / 2 + 1}. Listen to the pattern, then tap along.`
  }
  if (extras >= errors) return 'To avoid extra taps, count through the rests and tap once per gold count.'

  // Group the same position in each four-count bar. A late tap followed
  // by a miss there is useful evidence too, even when other taps are early.
  const groups = Array.from({ length: 8 }, () => [] as number[])
  slots.forEach(({ timing }, i) => {
    if (timing !== 'rest' && timing !== 'perfect') groups[i % 8].push(i)
  })
  const misses = (group: number[]) => group.filter(i => slots[i].timing === 'miss').length
  const focus = groups.sort((a, b) => b.length - a.length || misses(b) - misses(a))[0]
  const beats = focus.map(i => Math.floor(i / 2) + 1)
  const counts = beats.length === 1 ? String(beats[0]) : beats.slice(0, -1).join(', ') + ' and ' + beats.at(-1)
  const offbeat = focus[0] % 2 === 1
  // Keep the spoken cue short if the same count needs work across most of eight bars.
  const count = Math.floor((focus[0] % 8) / 2) + 1
  const target = beats.length > 4
    ? (offbeat ? 'the “and” after ' : 'count ') + count + ' in each bar'
    : offbeat ? 'the “and” after ' + counts : (beats.length > 1 ? 'beats ' : 'beat ') + counts
  if (focus.every(i => slots[i].timing === 'early')) return `Try tapping ${target} a little later.`
  if (focus.every(i => slots[i].timing === 'late')) return `Try tapping ${target} a little sooner.`
  if (offbeat) return `Aim for ${target}. Tap halfway between beats.`
  if (beats.length <= 4 && focus.every(i => slots[i].timing === 'miss')) {
    return `You missed ${target}. Count out loud and tap on ${beats.length === 1 ? 'that count' : 'those counts'}.`
  }
  return `Focus on ${target}. Say each count out loud to steady your timing.`
}

export function timingReport(round: Round) {
  const slots: Slot[] = Array.from({ length: roundBeats(round) * 2 }, () => ({ timing: 'rest' }))
  const totals: Totals = { perfect: 0, early: 0, late: 0, miss: 0 }
  const halfBeat = round.durationMs / slots.length
  for (const note of round.notes) {
    // Plot against the intended time, even if a late tap crossed into the next slot.
    const index = Math.round(note.atMs / halfBeat)
    const { status, points, offsetMs } = note
    const timing = status !== 'hit' ? 'miss' : points === 100 ? 'perfect' : offsetMs! < 0 ? 'early' : 'late'
    slots[index] = timing === 'miss' ? { timing } : { timing, offsetMs }
    totals[timing]++
  }
  return { slots, totals, advice: coach(slots, totals, round.extraTaps) }
}
