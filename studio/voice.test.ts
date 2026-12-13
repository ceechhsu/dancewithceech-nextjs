import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { TipVoice, type TipVoiceStatus } from './voice'

class Utterance {
  lang = ''
  onstart?: () => void
  onend?: () => void
  onerror?: () => void
  constructor(readonly text: string) {}
}

function device(t: TestContext) {
  const tips: Utterance[] = []
  const events: TipVoiceStatus[] = []
  const synth = {
    cancelled: 0,
    speak(tip: Utterance) { tips.push(tip) },
    cancel() {
      this.cancelled++
      tips.at(-1)?.onerror?.()
    },
  }
  Object.assign(globalThis, { SpeechSynthesisUtterance: Utterance, speechSynthesis: synth })
  t.after(() => {
    Reflect.deleteProperty(globalThis, 'SpeechSynthesisUtterance')
    Reflect.deleteProperty(globalThis, 'speechSynthesis')
  })
  return { voice: new TipVoice(status => events.push(status)), tips, events, synth }
}

test('no speech starts without a request, and a completed tip can be replayed', t => {
  const { voice, tips, events, synth } = device(t)
  assert.equal(voice.available, true)
  assert.equal(tips.length, 0)
  for (const text of ['Nice work!', 'Wait for beat 2.']) {
    voice.play(text)
    const tip = tips.at(-1)!
    assert.equal(tip.text, text)
    assert.equal(tip.lang, 'en-US')
    tip.onstart!()
    tip.onend!()
  }
  voice.stop()
  assert.deepEqual(events, ['speaking', 'idle', 'speaking', 'idle'])
  assert.equal(synth.cancelled, 0)
})

test('closing while queued cancels speech and stale events cannot affect a new tip', t => {
  const { voice, tips, events, synth } = device(t)
  voice.play('First')
  voice.stop()
  voice.stop()
  voice.play('Next')
  tips[0].onstart!()
  tips[0].onend!()
  tips[0].onerror!()
  tips[1].onstart!()
  voice.stop()
  assert.equal(synth.cancelled, 2)
  assert.deepEqual(events, ['speaking', 'idle', 'speaking', 'idle'])
})

test('a missing, blocked, or failed voice falls back to text', t => {
  const { voice, tips, events, synth } = device(t)
  assert.deepEqual(events, [])
  voice.play('First')
  tips[0].onerror!()
  synth.speak = () => { throw new Error('Speech blocked') }
  voice.play('Second')
  Reflect.deleteProperty(globalThis, 'speechSynthesis')
  assert.equal(voice.available, false)
  voice.play('Third')
  assert.deepEqual(events, ['speaking', 'unavailable', 'unavailable', 'unavailable'])
})

test('stalled requests time out, including when the device never reports completion', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { voice, tips, events, synth } = device(t)
  voice.play('Silent')
  t.mock.timers.tick(6_000)
  voice.play('Interrupted')
  tips[1].onstart!()
  t.mock.timers.tick(6_000)
  assert.equal(events.at(-1), 'speaking')
  t.mock.timers.tick(12_000)
  assert.deepEqual(events, ['speaking', 'unavailable', 'speaking', 'unavailable'])
  assert.equal(synth.cancelled, 2)
})
