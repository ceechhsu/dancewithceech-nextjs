import { assets } from './assets'
import type { StudioAudio } from './audio'

export function setupMilestone(audio: StudioAudio) {
  const modal = document.getElementById('milestone') as HTMLDialogElement
  const video = document.getElementById('milestoneVideo') as HTMLVideoElement
  const still = document.getElementById('milestoneStill')!
  const skip = document.getElementById('skipMilestone') as HTMLButtonElement
  const cue = assets + 'milestone.mp3'
  let timer = 0
  let run = 0
  let shownAt = 0
  function prepare() {
    if (video.hasAttribute('src')) return
    video.preload = 'auto'
    video.src = assets + 'milestone.mp4'
    audio.prepare(cue)
    const next = new Image()
    next.src = assets + 'golden-gate.webp'
  }
  function close() {
    if (!modal.open) return
    run++
    window.clearTimeout(timer)
    video.pause()
    audio.stop()
    modal.close()
  }
  function play(muted:boolean, reduced:boolean) {
    if (modal.open) return
    prepare()
    const id = ++run
    video.muted = true
    video.hidden = reduced
    still.hidden = !reduced
    shownAt = performance.now()
    modal.showModal()
    let startSound: (()=>Promise<void>) | undefined
    if (!muted) {
      try { startSound = audio.beginCue(cue) } catch { /* Visual milestone still plays. */ }
    }
    function start() {
      if (id!==run) return
      void startSound?.()
      startSound = undefined
      window.clearTimeout(timer)
      timer = window.setTimeout(close, 4250)
    }
    function fallback() {
      if (id!==run) return
      video.hidden = true
      video.pause()
      still.hidden = false
      start()
    }
    if (reduced) return start()
    video.currentTime = 0
    timer = window.setTimeout(fallback, 1800)
    void video.play().then(start, fallback)
  }
  skip.addEventListener('click',()=>{ if(performance.now()-shownAt>=500) close() })
  skip.addEventListener('keydown',e=>{ if(e.code==='Space') e.preventDefault() })
  video.addEventListener('ended',close)
  modal.addEventListener('cancel',e=>{e.preventDefault();close()})
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) close() })
  window.addEventListener('pagehide',close)
  return { isOpen:()=>modal.open, play, prepare }
}
