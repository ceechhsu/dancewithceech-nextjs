import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceRound, summarize, tapRound } from '../src/components/beatfirst-preview/engine'
import { createStudioRound, dancerFrame, ROUND_BEATS } from './round'

test('the existing scoring engine plays two full eight-counts at each track tempo', () => {
  for (const bpm of [92, 100, 108, 116]) {
    const beatMs = 60_000 / bpm
    let round = createStudioRound(bpm)
    assert.equal(round.notes.length, 16)
    assert.equal(round.notes[0].atMs, 0)
    assert.equal(round.notes[15].atMs, 15 * beatMs)
    assert.equal(round.durationMs, ROUND_BEATS * beatMs)
    for (const note of round.notes) round = tapRound(round, note.atMs).round
    assert.deepEqual(summarize(round), { hits: 16, total: 16, bestStreak: 16, score: 100, extraTaps: 0 })
  }
})

test('hits let the dancer finish a step, while a miss stays in the groove and can immediately recover', () => {
  const beatMs = 600
  let round = tapRound(createStudioRound(100), 0).round
  assert.deepEqual(dancerFrame(round, 0.85 * beatMs), { row: 0, column: 6, pose: 'accent' })
  round = advanceRound(round, 1.85 * beatMs)
  assert.deepEqual(dancerFrame(round, 1.85 * beatMs), { row: 1, column: 2, pose: 'recovery' })
  round = tapRound(round, 2 * beatMs).round
  assert.deepEqual(dancerFrame(round, 2.85 * beatMs), { row: 2, column: 6, pose: 'accent' })
})

test('count-in and completion cannot index outside the dancer atlas', () => {
  const round = createStudioRound(100)
  assert.deepEqual(dancerFrame(round, -1), { row: 0, column: 0, pose: 'groove' })
  assert.deepEqual(dancerFrame(round, round.durationMs + 500), { row: 15, column: 2, pose: 'groove' })
})

test('last tap window and duplicate taps preserve the live scoring rules', () => {
  for (const bpm of [92,100,108,116]) {
    const round = createStudioRound(bpm)
    const last = round.notes[15].atMs
    const hit = tapRound(round, last + 180)
    assert.equal(hit.round.notes[15].points, 40)
    assert.equal(dancerFrame(hit.round, round.durationMs - 1).column, 7)
    assert.equal(tapRound(round, last + 181).round.notes[15].status, 'miss')
    assert.equal(tapRound(hit.round, last + 181).round.extraTaps, 1)
    assert.equal(tapRound(round, -181).feedback, null)
    assert.equal(tapRound(round, -180).feedback, 'Early')
    assert.equal(tapRound(hit.round, round.durationMs).feedback, null)
  }
})

test('a perfect two-step traverses all 128 frames in order, including early-tap transitions', () => {
  for (const bpm of [92,100,108,116]) {
    let round = createStudioRound(bpm)
    const beat = round.durationMs / 16
    for (let i = 0; i < 16; i++) {
      round = tapRound(round, i * beat - 35).round
      if (i) assert.equal(dancerFrame(round, i * beat - 15).row, i - 1)
      for (let j = 0; j < 8; j++) {
        assert.deepEqual(dancerFrame(round, (i + j / 8) * beat), { row:i, column:j, pose:'accent' })
      }
    }
  }
})
