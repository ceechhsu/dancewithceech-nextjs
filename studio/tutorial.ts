import { assets } from './assets'
const seenKey = 'beatfirst-studio-v2/tutorial-1'

export function setupTutorial() {
  const dialog = document.getElementById('tutorial') as HTMLDialogElement
  const help = document.getElementById('helpPanel') as HTMLDialogElement
  const video = document.getElementById('guideVideo') as HTMLVideoElement
  const watch = document.getElementById('watchTutorial')!
  const skip = document.getElementById('skipTutorial')!
  const title = document.getElementById('tutorialTitle')!
  const copy = document.getElementById('guideCopy')!
  const label = document.getElementById('watchLabel')!
  let seen = false
  let generation = 0
  let timeout: number | undefined

  function markSeen() {
    seen = true
    try { localStorage.setItem(seenKey, '1') } catch { /* Keep it dismissed in this tab. */ }
  }

  function unload() {
    generation++
    clearTimeout(timeout)
    if (!video.hasAttribute('src')) return
    video.pause()
    video.removeAttribute('src')
    video.load()
  }

  function showCard(finished: boolean) {
    if (!dialog.open || dialog.dataset.mode !== 'playing') return
    unload()
    if (finished) markSeen()
    dialog.dataset.mode = 'intro'
    dialog.dataset.finished = String(finished)
    title.textContent = finished ? 'Your turn' : 'Video unavailable'
    copy.textContent = finished
      ? 'After four clicks, tap the first gold count. In Level 1, that’s the very next beat.'
      : 'Listen to the pattern, then press Play. Wait four clicks. Tap each gold count and skip the dim ones.'
    label.textContent = finished ? 'Watch again' : 'Try again'
    skip.textContent = 'Got it'
    skip.focus({ preventScroll: true })
  }

  function start() {
    if (dialog.open && dialog.dataset.mode === 'playing') return
    dialog.dataset.mode = 'playing'
    skip.textContent = 'Close'
    if (!dialog.open) dialog.showModal()
    video.muted = document.getElementById('sound')!.getAttribute('aria-pressed') === 'true'
    const id = ++generation
    const failed = () => { if (id === generation) showCard(false) }
    timeout = window.setTimeout(failed, 15_000)
    // Start in the original button gesture, including when replaying from Help.
    video.src = assets+'how-to-play.mp4'
    try {
      video.play().catch(error => {
        if (error.name !== 'AbortError') failed()
      })
      video.focus({ preventScroll: true })
    } catch { failed() }
  }

  function pause() {
    clearTimeout(timeout)
    if (video.hasAttribute('src')) video.pause()
  }

  function dismiss() {
    markSeen()
    unload()
    if (dialog.open) dialog.close()
    document.getElementById('play')!.focus({ preventScroll: true })
  }

  watch.addEventListener('click', start)
  skip.addEventListener('click', dismiss)
  document.getElementById('replayTutorial')!.addEventListener('click', () => {
    help.close()
    start()
  })
  video.addEventListener('playing', () => clearTimeout(timeout))
  video.addEventListener('ended', () => { if (video.ended) showCard(true) })
  video.addEventListener('error', () => { if (video.error) showCard(false) })
  dialog.addEventListener('cancel', event => {
    event.preventDefault()
    dismiss()
  })
  // Native close events are queued. An earlier close must never cancel a replay.
  dialog.addEventListener('close', () => {
    if (!dialog.open && (!seen || video.hasAttribute('src'))) dismiss()
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
  window.addEventListener('pagehide', pause)

  function offer(hasProgress: boolean) {
    if (seen || hasProgress || document.querySelector('dialog[open]')) return
    try { if (localStorage.getItem(seenKey)) return } catch { /* Storage is optional. */ }
    dialog.dataset.mode = 'intro'
    dialog.showModal()
  }

  return { offer, isOpen: () => dialog.open }
}
