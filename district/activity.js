// Keep this independent from the render loop, cloud saves and multiplayer polling.
window.startDistrictActivity = function ({guest, ownerKey, headers, stopped}) {
  const uuid = () => crypto.randomUUID()
  const valid = id => /^[a-f0-9-]{36}$/.test(id)
  const storageKey = 'groove.activity.guest'
  let visit = uuid(), visitor = null, previous = null
  try {
    const key = 'groove.activity.visit'
    const prior = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (performance.getEntriesByType('navigation')[0]?.type === 'reload' &&
        prior?.owner === headers['x-groove-tab'] && valid(prior.visit)) visit = prior.visit
    sessionStorage.setItem(key, JSON.stringify({owner: headers['x-groove-tab'], visit}))
    if (guest) {
      visitor = localStorage.getItem('groove.activity.browser')
      if (!valid(visitor)) {
        visitor = uuid()
        localStorage.setItem('groove.activity.browser', visitor)
      }
    } else {
      previous = sessionStorage.getItem(storageKey)
      sessionStorage.removeItem(storageKey)
      if (!valid(previous)) previous = null
    }
  } catch { if (guest && !valid(visitor)) visitor = uuid() }

  const endpoint = guest ? '/groove/guest/activity' : '/groove/activity'
  let last = performance.now(), input = last, visible = !document.hidden
  let hour = Math.floor(Date.now()/3600000), bucket = uuid(), seq = 0, ms = 0, counters = {}
  let dirty = visible, ended = false
  function send() {
    if (!dirty || ended) return
    dirty = false
    const body = JSON.stringify({ownerKey, visit, visitor, previous, bucket, seq: ++seq, ms: Math.min(3600000, Math.floor(ms)), counters})
    const sent = bucket, n = seq
    fetch(endpoint, {method:'POST', headers, body, keepalive:true}).then(res => {
      if (!res.ok) throw Error()
      previous = null
    }).catch(() => { if (sent === bucket && n === seq) dirty = true })
  }
  function advance() {
    const now = performance.now(), wall = Date.now()
    const next = Math.floor(wall/3600000)
    // Never charge an entire background sleep if a browser skipped visibilitychange.
    const elapsed = visible && !stopped() ? Math.max(0, Math.min(now, input+120000)-Math.max(last,now-35000)) : 0
    const tail = next === hour ? 0 : Math.min(elapsed, wall%3600000)
    if (elapsed) { ms += elapsed-tail; dirty = true }
    if (next !== hour) {
      send()
      hour = next; bucket = uuid(); seq = 0; ms = tail; counters = {}; dirty = tail>0
    }
    last = now
  }
  function interact() {
    if (ended || !visible || stopped()) return
    if (performance.now()-input >= 120000) advance()
    input = performance.now()
  }
  for (const type of ['keydown','pointerdown','pointermove','wheel','touchstart'])
    window.addEventListener(type, interact, {passive:true,capture:true})
  function flush() { advance(); send() }
  document.addEventListener('visibilitychange', () => {
    const wasVisible = visible
    flush()
    visible = !document.hidden
    if (!wasVisible && visible) input = last
  })
  window.addEventListener('pagehide', () => { flush(); visible = false })
  window.addEventListener('pageshow', () => { last = input = performance.now(); visible = !document.hidden })
  const timer = setInterval(flush,30000)
  send()
  return {
    count(key) {
      if (ended || stopped()) return
      advance()
      counters[key] = (counters[key] || 0)+1
      dirty = true
      send()
    },
    convert() {
      try { sessionStorage.setItem(storageKey,visit) } catch {}
      flush()
    },
    stop() { flush(); ended = true; clearInterval(timer) }
  }
}
