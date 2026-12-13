import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceRound, summarize, tapRound } from '../src/components/beatfirst-preview/engine'
import { chart, lessons } from './lessons'
import { timingReport } from './report'

// Alter selected half-beat slots, leaving all other targets on time.
function play(level: number, changes: Record<number, number | 'skip'> = {}) {
  let round = chart(level - 1)
  const slots = lessons[level - 1].noteAtSlot
  for (const [slot, index] of slots.entries()) {
    const offset = changes[slot] ?? 0
    if (index >= 0 && offset !== 'skip') round = tapRound(round, round.notes[index].atMs + offset).round
  }
  return advanceRound(round, round.durationMs)
}

test('every level shows all 32 or 64 positions, with only the written pattern counted', () => {
  assert.equal(lessons.length, 24)
  for (const [i, lesson] of lessons.entries()) {
    const round = play(i + 1)
    const { slots, totals, advice } = timingReport(round)
    assert.equal(slots.length, i < 12 ? 32 : 64)
    assert.deepEqual(slots.map(s => s.timing), lesson.noteAtSlot.map(n => n < 0 ? 'rest' : 'perfect'))
    assert.deepEqual(totals, { perfect: round.notes.length, early: 0, late: 0, miss: 0 })
    assert.match(advice, /perfect/i)
    assert(advice.length <= 90)
  }
})

test('the two halves are scored separately, including the last and after beat 32', () => {
  const round = play(17, { 31: -90, 32: 80, 63: 'skip' })
  const { slots, totals, advice } = timingReport(round)
  assert.equal(slots[0].timing, 'perfect')
  assert.equal(slots[31].timing, 'early')
  assert.equal(slots[32].timing, 'late')
  assert.equal(slots[63].timing, 'miss')
  assert.deepEqual(totals, { perfect: 37, early: 1, late: 1, miss: 1 })
  assert.match(advice, /“and” after 16 and 32/)
})

test('endurance coaching names a repeated count instead of reading eight beat numbers', () => {
  const changes = Object.fromEntries(Array.from({ length: 8 }, (_, bar) => [bar * 8 + 7, 90]))
  const { advice, totals } = timingReport(play(17, changes))
  assert.equal(totals.late, 8)
  assert.match(advice, /“and” after 4.*sooner/)
  assert(advice.length <= 90)
})

test('leading rests and the last offbeat are retained in the second half', () => {
  const { slots, totals, advice } = timingReport(play(20, { 63: 'skip' }))
  assert.equal(slots[32].timing, 'rest')
  assert.equal(slots[34].timing, 'perfect')
  assert.equal(slots[63].timing, 'miss')
  assert.deepEqual(totals, { perfect: 31, early: 0, late: 0, miss: 1 })
  assert.match(advice, /“and” after 32/)
})

test('the engine decides perfect hits, including its exact boundaries, before any rounding', () => {
  const round = play(2, { 0: -60, 2: 60, 4: -60.25, 5: 60.25, 8: -180, 10: 180, 30: 'skip' })
  const { slots, totals } = timingReport(round)
  assert.deepEqual(slots.slice(0, 6), [
    { timing: 'perfect', offsetMs: -60 }, { timing: 'rest' },
    { timing: 'perfect', offsetMs: 60 }, { timing: 'rest' },
    { timing: 'early', offsetMs: -60.25 }, { timing: 'late', offsetMs: 60.25 },
  ])
  assert.deepEqual(slots[30], { timing: 'miss' })
  assert.deepEqual(totals, { perfect: 15, early: 2, late: 2, miss: 1 })
})

test('repeated offbeat trouble takes priority over a single early tap', () => {
  const round = play(5, { 10: -80, 15: 90, 23: 'skip' })
  const { advice, totals } = timingReport(round)
  assert.equal(summarize(round).score, 92)
  assert.deepEqual(totals, { perfect: 17, early: 1, late: 1, miss: 1 })
  assert.match(advice, /“and”/)
  assert.match(advice, /8 and 12/)
  assert(advice.length <= 90)
})

test('coaching distinguishes direction, missed counts and the last offbeat', () => {
  assert.match(timingReport(play(1, { 4: -80 })).advice, /3.*later/)
  assert.match(timingReport(play(1, { 4: 80 })).advice, /3.*sooner/)
  assert.match(timingReport(play(1, { 30: 'skip' })).advice, /16/)
  assert.match(timingReport(play(8, { 31: 'skip' })).advice, /“and” after 16/)
  const mixed = timingReport(play(12, { 5: -80, 21: 80 }))
  assert.match(mixed.advice, /3 and 11/)
  assert.doesNotMatch(mixed.advice, /sooner|later|perfect/i)
})

test('an extra tap never turns a rest into a miss or earns perfect praise', () => {
  let round = chart(7)
  round = tapRound(round, 0).round
  for (const note of round.notes) round = tapRound(round, note.atMs).round
  const { slots, totals, advice } = timingReport(round)
  assert.equal(round.extraTaps, 1)
  assert.deepEqual(slots[0], { timing: 'rest' })
  assert.deepEqual(totals, { perfect: 16, early: 0, late: 0, miss: 0 })
  assert.match(advice, /extra|rest/i)
  assert.doesNotMatch(advice, /perfect/i)
})

test('a silent round coaches the actual first target, even with a leading rest', () => {
  const round = chart(7)
  const { totals, advice } = timingReport(advanceRound(round, round.durationMs))
  assert.equal(totals.miss, 16)
  assert.match(advice, /2/)
  assert(advice.length <= 90)
})
