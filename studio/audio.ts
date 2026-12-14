import { LEVEL } from '../src/components/beatfirst-preview/engine'
import { ROUND_BEATS } from './round'

// A short wooden rim tap, with an upper partial for small phone speakers.
function rimTap(context: AudioContext, accent: boolean) {
  const rate = context.sampleRate
  const click = context.createBuffer(1, Math.ceil(rate * 0.125), rate)
  const data = click.getChannelData(0)
  const pitch = accent ? 940 : 700
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    const phase = 2 * Math.PI * pitch * t
    const ring = .46 * Math.sin(phase) * Math.exp(-t / .023)
    const snap = .28 * Math.sin(2.43 * phase) * Math.exp(-t / .008)
    data[i] = (ring + snap) * Math.min(1, t / .0006, (.125 - t) / .008)
  }
  return click
}

// A short drum with a descending body and a woody midrange attack for phone speakers.
function boom(context: AudioContext, accent: boolean) {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.ceil(rate * .20), rate)
  const samples = buffer.getChannelData(0)
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate
    const phase = 2 * Math.PI * ((accent ? 80 : 88) * t + 2.4 * (1 - Math.exp(-t / .016)))
    const body = .61 * Math.sin(phase) * Math.exp(-t / .062)
    const tone = .26 * Math.sin(2.98 * phase) * Math.exp(-t / .042)
    const tap = .18 * Math.sin(2 * Math.PI * 760 * t) * Math.exp(-t / .010)
    const envelope = Math.min(1, t / .001, (.20 - t) / .025)
    samples[i] = (accent ? 1 : .75) * envelope * Math.tanh(body + tone + tap)
  }
  return buffer
}

export class StudioAudio {
  private context?: AudioContext
  private tracks = new Map<string, Promise<ArrayBuffer>>()
  // Keep the current song ready for retries without retaining all PCM buffers.
  private decoded?: { file:string, buffer:AudioBuffer }
  private generation = 0
  private mix?: GainNode
  private sources: AudioBufferSourceNode[] = []
  private muted = false
  private downbeat = 0
  private lastTime = -Infinity

  private load(file: string) {
    const cached = this.tracks.get(file)
    if (cached) return cached
    const request = fetch(file).then(response => {
      if (!response.ok) throw new Error('Music could not load')
      return response.arrayBuffer()
    }).catch(error => {
      this.tracks.delete(file)
      throw error
    })
    this.tracks.set(file, request)
    return request
  }

  // Preload the selection without creating an audio session before a gesture.
  prepare(file: string) {
    void this.load(file).catch(() => { /* Start retries failed preloads. */ })
  }

  private async decode(context: AudioContext, file: string) {
    if (this.decoded?.file===file) return this.decoded.buffer
    const bytes = await this.load(file)
    // decodeAudioData consumes its input. Preserve the shared preload for a rapid replay.
    try {
      const buffer = await context.decodeAudioData(bytes.slice(0))
      this.decoded = { file, buffer }
      return buffer
    } catch (error) {
      // A truncated download should trigger a new request on Retry.
      this.tracks.delete(file)
      throw error
    }
  }

  start(file: string, bpm: number, access?: Promise<void>, beats: number = ROUND_BEATS) {
    return this.schedule(bpm, file, access, beats)
  }

  demo(bpm: number, beatOffsets: readonly number[], access?: Promise<void>): Promise<void> {
    return this.schedule(bpm, beatOffsets, access)
  }

  private async schedule(bpm: number, sequence: string | readonly number[], access?: Promise<void>, beats: number = ROUND_BEATS) {
    this.stop()
    if (!Number.isFinite(bpm) || bpm <= 0) throw new RangeError('Choose a positive tempo')
    if (beats !== ROUND_BEATS && beats !== 2 * ROUND_BEATS) throw new RangeError('Choose one or two full phrases')
    if (typeof sequence !== 'string' && sequence.some(offset => !Number.isFinite(offset) || offset < 0)) {
      throw new RangeError('Choose nonnegative beat offsets')
    }
    const id = this.generation
    const context = this.context ??= new AudioContext({ latencyHint: 'interactive' })
    // Resume in the original mobile gesture, but schedule no sounds until
    // the account check for an advanced level has also completed.
    const [, part] = await Promise.all([
      context.resume(), typeof sequence === 'string' ? this.decode(context, sequence) : [...sequence], access,
    ])
    if (id !== this.generation) throw new DOMException('Round cancelled', 'AbortError')
    if (context.state !== 'running') throw new Error('Audio could not start')

    const mix = this.mix = context.createGain()
    mix.gain.value = this.muted ? 0 : 1
    mix.connect(context.destination)
    const beat = 60 / bpm
    this.lastTime = -Infinity

    const play = (buffer: AudioBuffer, at: number, repeat = false) => {
      const source = context.createBufferSource()
      source.buffer = buffer
      if (repeat) {
        // Loop the decoded 16-beat phrase on the audio clock. Keep the tiny
        // seam envelope separate from mute so it never unmutes the player.
        source.loop = true
        source.loopEnd = Math.min(ROUND_BEATS * beat, buffer.duration)
        const seam = at + source.loopEnd
        const envelope = context.createGain()
        envelope.gain.setValueAtTime(1, seam - .002)
        envelope.gain.linearRampToValueAtTime(0, seam)
        envelope.gain.linearRampToValueAtTime(1, seam + .00025)
        source.connect(envelope)
        envelope.connect(mix)
      } else source.connect(mix)
      source.onended = () => source.disconnect()
      source.start(at)
      if (repeat) source.stop(at + beats * beat)
      this.sources.push(source)
    }

    if (Array.isArray(part)) {
      const strong = boom(context, true)
      const regular = boom(context, false)
      this.downbeat = context.currentTime + .22
      for (const offset of part) play(offset === 0 ? strong : regular, this.downbeat + offset * beat)
      return
    }

    const strong = rimTap(context, true)
    const regular = rimTap(context, false)
    const countStart = context.currentTime + .09
    this.downbeat = countStart + LEVEL.countInBeats * beat
    for (let i = 0; i < LEVEL.countInBeats; i++) {
      play(i === 0 ? strong : regular, countStart + i * beat)
    }
    // Only loop legacy half-length recordings. The new endurance mixes have
    // a different second half, with a small tolerance for decoder rounding.
    play(part, this.downbeat, beats > ROUND_BEATS && part.duration < beats*beat-.05)
    // Fade only the final 20 ms of the entire round.
    const end = this.downbeat + beats * beat
    mix.gain.setTargetAtTime(0, end - .020, .003)
  }

  // Video remains muted so mobile autoplay works. Use the already unlocked
  // gameplay context for the fanfare and cancel it just like a song on exit.
  beginCue(file: string) {
    this.stop()
    const id = this.generation
    const context = this.context ??= new AudioContext({ latencyHint: 'interactive' })
    const ready = Promise.all([context.resume(), this.decode(context, file)]).catch(() => null)
    return async () => {
      const data = await ready
      if (!data || id !== this.generation || this.muted || context.state !== 'running') return
      const mix = this.mix = context.createGain()
      mix.connect(context.destination)
      const source = context.createBufferSource()
      source.buffer = data[1]
      source.connect(mix)
      source.onended = () => source.disconnect()
      this.sources.push(source)
      source.start()
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (this.mix) this.mix.gain.setTargetAtTime(muted ? 0 : 1, this.mix.context.currentTime, .004)
  }

  get interrupted() {
    return !!this.mix && this.context?.state !== 'running'
  }

  elapsedMs() {
    const context = this.context
    if (!context || !this.mix) return 0
    // Match the audible output clock. The render head can lead speaker output considerably.
    const stamp = context.getOutputTimestamp?.()
    const audible = stamp?.contextTime && stamp.performanceTime
      ? stamp.contextTime + (performance.now() - stamp.performanceTime) / 1000
      : context.currentTime - (context.outputLatency || context.baseLatency || 0)
    // Output latency estimates can jitter at device startup. Never rewind the choreography.
    this.lastTime = Math.max(this.lastTime, (audible - this.downbeat) * 1000)
    return this.lastTime
  }

  stop() {
    this.generation++
    const mix = this.mix
    if (!mix) return
    const now = mix.context.currentTime
    mix.gain.cancelScheduledValues(now)
    mix.gain.setTargetAtTime(0, now, .002)
    for (const source of this.sources) source.stop(now + .012)
    if (this.interrupted) mix.disconnect()
    else setTimeout(() => mix.disconnect(), 30)
    this.sources = []
    this.mix = undefined
  }
}
