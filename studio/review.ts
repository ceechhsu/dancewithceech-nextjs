import type { Round } from '../src/components/beatfirst-preview/engine'
import { timingReport } from './report'
import { TipVoice, type TipVoiceStatus } from './voice'

const grid = document.getElementById('timingGrid')!
const detail = document.getElementById('beatDetail')!
const advice = document.getElementById('advice')!
const hear = document.getElementById('hearTip') as HTMLButtonElement
const voiceLabel = document.getElementById('voiceLabel')!
const icons = { perfect:'check', early:'early', late:'late', miss:'x' }

function showVoice(status: TipVoiceStatus) {
  hear.dataset.status = status
  voiceLabel.textContent = status === 'speaking' ? 'Stop' : status === 'unavailable' ? 'No voice' : 'Hear tip'
  if (status === 'unavailable') hear.disabled = true
}
const voice = new TipVoice(showVoice)

// Only accept a press that began on the same, already enabled control.
// Keyboard and assistive technology can issue a click without pointerdown.
export function onPress(button: HTMLButtonElement, action: () => void) {
  let pressed = false
  button.addEventListener('pointerdown', e => {
    pressed = !button.disabled && e.isPrimary && e.button === 0
  })
  button.addEventListener('pointercancel', () => { pressed = false })
  button.addEventListener('click', e => {
    if (!button.disabled && (e.detail === 0 || pressed)) action()
    pressed = false
  })
}

onPress(hear, () => {
  if (hear.hidden) return
  if (hear.dataset.status === 'speaking') voice.stop()
  else voice.play(advice.textContent!)
})

export function stopTip() {
  voice.stop()
}

export function drawReview(round: Round, muted: boolean) {
  const { slots, totals, advice: tip } = timingReport(round)
  advice.textContent = tip
  hear.hidden = muted || !voice.available
  hear.disabled = true
  showVoice('idle')
  for (const [kind, total] of Object.entries(totals)) {
    document.getElementById(kind + 'Count')!.textContent = String(total)
  }
  grid.replaceChildren()
  const beats = slots.length / 2
  grid.dataset.beats = String(beats)
  grid.setAttribute('aria-label', 'Tap timing for beats 1 to ' + beats)
  const hint = () => grid.scrollHeight > grid.clientHeight + 1
    ? 'Scroll for all ' + beats + ' beats · Tap a count for timing'
    : 'Tap a count for timing · Dim counts are rests'
  let selected: HTMLButtonElement | undefined
  slots.forEach(({ timing, offsetMs }, i) => {
    const beat = Math.floor(i / 2) + 1
    const name = i % 2 ? '“&” after ' + beat : 'Beat ' + beat
    const label = i % 2 ? '&' : String(beat)
    if (timing === 'rest') {
      const rest = document.createElement('span')
      rest.dataset.timing = timing
      rest.textContent = label
      rest.setAttribute('aria-hidden', 'true')
      grid.append(rest)
      return
    }
    const tile = document.createElement('button')
    tile.type = 'button'
    tile.disabled = true
    tile.className = timing
    tile.dataset.timing = timing
    tile.innerHTML = '<b></b><svg aria-hidden="true"><use href="#' + icons[timing] + '"/></svg>'
    tile.firstElementChild!.textContent = label
    const ms = Math.round(Math.abs(offsetMs ?? 0))
    const delta = ms ? ms + ' ms ' + (offsetMs! < 0 ? 'early' : 'late') : 'Right on time'
    const info = name + ' · ' + (timing === 'miss' ? 'Missed' : (timing === 'perfect' ? 'Perfect · ' : '') + delta)
    tile.setAttribute('aria-label', info.replace('“&”', 'And'))
    tile.setAttribute('aria-pressed', 'false')
    onPress(tile, () => {
      selected?.setAttribute('aria-pressed', 'false')
      selected = selected === tile ? undefined : tile
      selected?.setAttribute('aria-pressed', 'true')
      detail.textContent = selected ? info : hint()
    })
    grid.append(tile)
  })
  grid.scrollTop = 0
  detail.textContent = hint()
}

export function enableReview() {
  hear.disabled = hear.hidden
  grid.querySelectorAll('button').forEach(tile => { tile.disabled = false })
}
