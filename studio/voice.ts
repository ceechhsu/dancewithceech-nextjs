export type TipVoiceStatus = 'idle' | 'speaking' | 'unavailable'

export class TipVoice {
  private current?: SpeechSynthesisUtterance
  private timeout?: ReturnType<typeof setTimeout>

  constructor(private onChange: (status: TipVoiceStatus) => void) {}

  get available(): boolean {
    try {
      return typeof SpeechSynthesisUtterance === 'function'
        && typeof globalThis.speechSynthesis?.speak === 'function'
        && typeof globalThis.speechSynthesis.cancel === 'function'
    } catch {
      return false
    }
  }

  // Call directly from a tap. Waiting for voices to load can lose mobile user activation.
  play(text: string): void {
    this.stop()
    if (!this.available || !text.trim()) return this.onChange('unavailable')
    try {
      const tip = this.current = new SpeechSynthesisUtterance(text.trim())
      tip.lang = 'en-US'
      const finish = (status: TipVoiceStatus, cancel = false) => {
        if (this.current === tip) this.finish(status, cancel)
      }
      // A browser can expose the API without a working voice, or omit the end event.
      const guard = (ms: number) => {
        if (this.current !== tip) return
        clearTimeout(this.timeout)
        this.timeout = setTimeout(() => finish('unavailable', true), ms)
      }
      tip.onstart = () => guard(18_000)
      tip.onend = () => finish('idle')
      tip.onerror = () => finish('unavailable')
      guard(6_000)
      speechSynthesis.speak(tip)
      if (this.current === tip) this.onChange('speaking')
    } catch {
      this.finish('unavailable', true)
    }
  }

  stop(): void {
    if (this.current) this.finish('idle', true)
  }

  private finish(status: TipVoiceStatus, cancel: boolean): void {
    clearTimeout(this.timeout)
    const tip = this.current
    this.current = undefined
    if (tip && cancel) {
      // Even queued speech must stop on Continue. Ignore any events from that request.
      try { speechSynthesis.cancel() } catch { /* The device voice is unavailable. */ }
    }
    this.onChange(status)
  }
}
