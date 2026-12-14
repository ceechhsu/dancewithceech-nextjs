import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { StudioAudio } from './audio'
import { intro, advanced } from './catalog'

// Observe audio-clock scheduling independently of a browser's frame rate.
function capture(t: TestContext) {
  class Source {
    loop = false
    loopEnd = 0
    startAt = 0
    stopAt?: number
    start(at: number) { this.startAt = at }
    stop(at: number) { this.stopAt = at }
    connect() {}
    disconnect() {}
  }
  const sources: Source[] = []
  const fades: number[] = []
  const ramps: number[][] = []
  let duration = 0
  class Context {
    currentTime = 1
    state = 'running'
    sampleRate = 48000
    resume() {}
    decodeAudioData() { return { duration } }
    createBuffer(_: number, size: number) { return { getChannelData: () => new Float32Array(size) } }
    createBufferSource() {
      const node = new Source()
      sources.push(node)
      return node
    }
    createGain() {
      return {
        context: this, connect() {}, disconnect() {},
        gain: {
          setValueAtTime() {}, cancelScheduledValues() {},
          linearRampToValueAtTime(value: number, at: number) { ramps.push([value, at]) },
          setTargetAtTime(_: number, at: number) { fades.push(at) },
        },
      }
    }
  }
  t.mock.method(globalThis, 'fetch', async () => new Response('track'))
  Object.assign(globalThis, { AudioContext: Context })
  t.after(() => { Reflect.deleteProperty(globalThis, 'AudioContext') })
  return { sources, fades, ramps, reset(seconds: number) {
    sources.length = fades.length = ramps.length = 0
    duration = seconds
  } }
}

test('every track has one count-in, one song and one final fade over 16 or 32 beats', async t => {
  const { sources, fades, ramps, reset } = capture(t)
  for (const { id, bpm } of [...intro, ...advanced]) {
    const beat = 60 / bpm
    const duration = Math.round(16 * beat * 48000) / 48000
    for (const beats of [16, 32]) {
      reset(duration)
      const player = new StudioAudio()
      if (beats === 16) await player.start(id, bpm)
      else await player.start(id, bpm, Promise.resolve(), beats)
      assert.equal(sources.length, 5)
      assert.deepEqual(sources.map(s => s.startAt), [0, 1, 2, 3, 4].map(i => 1.09 + i * beat))
      const song = sources[4]
      const end = song.startAt + beats * beat
      assert.deepEqual(fades, [end - .020])
      assert.equal(song.loop, beats === 32)
      if (beats === 32) {
        assert.ok(Math.abs(song.loopEnd - 16 * beat) < 1 / 48000)
        assert.equal(song.stopAt, end)
        const seam = song.startAt + song.loopEnd
        assert.deepEqual(ramps, [[0, seam], [1, seam + .00025]])
        player.stop()
        assert.equal(song.stopAt, 1.012)
      } else assert.deepEqual(ramps, [])
    }
  }
})

test('the pattern demonstration still plays only its written taps', async t => {
  const { sources, fades, ramps } = capture(t)
  await new StudioAudio().demo(120, [1, 1.5, 3, 3.5])
  assert.deepEqual(sources.map(s => Math.round(s.startAt * 1000)), [1720, 1970, 2720, 2970])
  assert.ok(sources.every(s => !s.loop))
  assert.equal(fades.length + ramps.length, 0)
})

test('full-length songs use the whole recording after four clicks with no loop at beat 16', async t=>{
  const {sources, fades, ramps, reset}=capture(t)
  for(const bpm of [92,116,110,114,100,112,108,120,110,118,112,114]){
    const seconds=60/bpm
    reset(Math.round(32*seconds*44100)/44100)
    await new StudioAudio().start('song',bpm,undefined,32)
    assert.equal(sources.length,5)
    assert.equal(sources[4].startAt,1.09+4*seconds)
    assert.equal(sources[4].loop,false)
    assert.deepEqual(ramps,[])
    assert.deepEqual(fades,[sources[4].startAt+32*seconds-.02])
  }
})
