import { assets } from './assets'
import { lessons, cleared, guestLimit } from './lessons'

export type ScoresView = {
  level: number
  bests: readonly number[]
  attemptCount: number
  recent: readonly {
    levelId: number, score: number, completedAt: string, hits: number, total: number, bestStreak: number
  }[]
  profile: { displayName: string, listed: boolean } | null
  entries: readonly { rank: number, displayName: string, score: number, isYou: boolean }[]
  signedIn: boolean
  canSavePass: boolean
  online: boolean
  loading: boolean
  message: string
  rewards?: { points:number, streak:number, best:number, awarded:boolean, restarted:boolean }
}

type Actions = {
  level: (n: number) => void
  profile: (displayName: string, listed: boolean) => void
  signIn: () => void
  signOut: () => void
  retry: () => void
}

const dateFormat = new Intl.DateTimeFormat(undefined, { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' })
function element<K extends keyof HTMLElementTagNameMap>(tag: K, content: string) {
  const el = document.createElement(tag)
  el.textContent = content
  return el
}

export function createScoresPanel(actions: Actions) {
  const panel = document.getElementById('scoresPanel') as HTMLDialogElement
  // Only static markup goes here. Names, messages and scores are plain text.
  panel.innerHTML = `
    <div class="scoresHead">
      <div class="row">
        <h2><svg aria-hidden="true"><use href="#cup"/></svg>Scores</h2>
        <button type="button" id="refreshScores" aria-label="Refresh scores" title="Refresh scores" hidden>
          <svg aria-hidden="true"><use href="#again"/></svg>
        </button>
        <button type="button" id="closeScores" aria-label="Close scores" autofocus>
          <svg aria-hidden="true"><use href="#x"/></svg>
        </button>
      </div>
      <div role="tablist" aria-label="Scores">
        <button type="button" id="recordsTab" role="tab" aria-selected="true" aria-controls="scoreRecords">My records</button>
        <button type="button" id="topTab" role="tab" aria-selected="false" aria-controls="scoreTop" tabindex="-1">Top 10</button>
      </div>
    </div>
    <div id="scoresBody">
      <div class="scoreAccount">
        <p id="scoreAccountLabel"></p>
        <button type="button" id="scoreSignIn" hidden>Sign in with Google</button>
        <button type="button" id="scoreSignOut" hidden>Sign out</button>
      </div>
      <p id="guestNote" hidden><span id="guestInfo"></span> <a href="https://dancewithceech.com/privacy" target="_blank" rel="noopener noreferrer">Privacy</a></p>
      <p id="scoreMessage"  role="status"></p>
      <section id="scoreRecords" role="tabpanel" aria-labelledby="recordsTab" tabindex="0">
        <div id="accountRewards" hidden>
          <div><strong id="rhythmPoints"></strong>Rhythm Points</div>
          <div><strong id="dayStreak"></strong>Day streak</div>
          <div><strong id="bestStreak"></strong>Best streak</div>
          <p id="dailyBonus"></p>
        </div>
        <div class="row"><h3>Personal bests</h3><span id="attemptCount"></span></div>
        <ol id="scoreBests" aria-label="Best scores by level"></ol>
        <div class="row"><h3>Recent rounds</h3><span>Score / 100</span></div>
        <ol id="scoreRecent"></ol>
        <p id="noRounds">Finish a round to see your timing score here.</p>
      </section>
      <section id="scoreTop" role="tabpanel" aria-labelledby="topTab" tabindex="0" hidden>
        <div class="leaderChoice">
          <select id="scoreLevel" aria-label="Leaderboard level"></select>
          <div>Your best<strong id="levelBest"></strong></div>
        </div>
        <form id="scoreProfile" hidden>
          <div class="row">
            <label for="publicName">Public nickname</label>
            <button type="button" id="hideScores">Hide my scores</button>
          </div>
          <div class="scoreNameEntry">
            <input id="publicName" type="text" placeholder="Nickname" autocomplete="off" autocapitalize="off"
              spellcheck="false" aria-describedby="nameHelp nameError" required>
            <button type="submit" id="listScores">Join Top 10</button>
          </div>
          <p id="nameError" role="alert"></p>
          <p id="nameHelp"></p>
        </form>
        <h3>Leaderboard</h3>
        <ol id="leaderEntries" aria-label="Top scores"></ol>
        <p id="noEntries"></p>
      </section>
    </div>`
  const get = <T extends HTMLElement = HTMLElement>(id:string) => panel.querySelector<T>('#' + id)!
  const button = (id:string) => get<HTMLButtonElement>(id)
  const body = get('scoresBody')
  const tabs = [button('recordsTab'), button('topTab')]
  function select(index: number) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === index))
      tab.tabIndex = i === index ? 0 : -1
      get(tab.getAttribute('aria-controls')!).hidden = i !== index
    })
    body.scrollTop = 0
  }
  tabs.forEach((tab, i) => {
    tab.onclick = () => select(i)
    tab.onkeydown = event => {
      const { key } = event
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(key)) return
      event.preventDefault()
      const next = key === 'Home' ? 0 : key === 'End' ? 1 : 1 - i
      select(next)
      tabs[next].focus()
    }
  })
  button('closeScores').onclick = () => panel.close()
  button('scoreSignIn').onclick = () => actions.signIn()
  button('scoreSignOut').onclick = () => actions.signOut()
  button('refreshScores').onclick = () => actions.retry()

  const picker = get<HTMLSelectElement>('scoreLevel')
  picker.onchange = () => actions.level(Number(picker.value))
  const tiles = lessons.map((song, index) => {
    const label = 'Level ' + (index + 1)
    picker.add(new Option(label + ' · ' + song.title, String(index + 1)))
    const tile = document.createElement('li')
    tile.dataset.level = String(index + 1)
    const cover = document.createElement('img')
    cover.alt = ''
    cover.src = assets+'cover-' + song.sourceIndex + '.webp'
    const score = document.createElement('strong')
    tile.append(cover, element('span', label), score)
    get('scoreBests').append(tile)
    return { tile, score, label }
  })

  const name = get<HTMLInputElement>('publicName')
  const form = get<HTMLFormElement>('scoreProfile')
  let savedName = ''
  function resetError() {
    name.removeAttribute('aria-invalid')
    get('nameError').textContent = ''
  }
  name.oninput = resetError
  form.onsubmit = event => {
    event.preventDefault()
    if (form.hidden || button('listScores').disabled) return
    const value = name.value.trim().replace(/\s+/g, ' ')
    if (!/^[a-zA-Z0-9 ._-]{3,20}$/.test(value)) {
      get('nameError').textContent = 'Use 3–20 characters from A–Z, 0–9, spaces, periods, underscores or hyphens.'
      name.setAttribute('aria-invalid', 'true')
      name.focus()
      return
    }
    name.value = value
    actions.profile(value, true)
  }
  button('hideScores').onclick = () => {
    name.value = savedName
    resetError()
    actions.profile(savedName, false)
  }
  panel.addEventListener('close', () => {
    name.value = savedName
    resetError()
    body.scrollTop = 0
  })

  function render(view: ScoresView) {
    const { bests, level, attemptCount, online, signedIn, loading, profile } = view
    const listed = !!profile?.listed
    const rewards = view.rewards
    get('accountRewards').hidden = !signedIn || !rewards
    if (rewards) {
      get('rhythmPoints').textContent = rewards.points.toLocaleString()
      get('dayStreak').textContent = String(rewards.streak)
      get('bestStreak').textContent = String(rewards.best)
      get('dailyBonus').textContent = (rewards.restarted ? 'Welcome back! Your streak restarted. ' : '') +
        (rewards.awarded ? '+25 points for today’s check-in.' : 'Daily bonus collected. Come back tomorrow!')
    }
    get('guestNote').hidden = !online || signedIn
    get('guestInfo').textContent = view.canSavePass
      ? 'Sign in to save your passes. Other guest scores stay in this browser.'
      : guestLimit()===2 ? 'Play Levels 1 and 2 as a guest. Sign in to continue to Level 3.' : 'Play Level 1 as a guest. Sign in to save your scores and play Levels 2–24.'
    button('scoreSignIn').hidden = !online || signedIn
    button('scoreSignOut').hidden = !signedIn
    button('refreshScores').hidden = !online
    for (const id of ['refreshScores', 'scoreSignIn', 'scoreSignOut', 'listScores', 'hideScores']) {
      button(id).disabled = loading
    }
    get('scoreAccountLabel').textContent = signedIn ? 'Signed in' : online ? 'Save across devices' : 'Saved in this browser'
    get('scoreMessage').textContent = loading ? 'Loading scores…' : view.message
    get('attemptCount').textContent = attemptCount.toLocaleString() + (attemptCount === 1 ? ' round' : ' rounds')
    tiles.forEach(({ tile, score, label }, i) => {
      const best = bests[i]
      score.textContent = String(best ?? '—')
      tile.dataset.state = best == null ? 'unplayed' : cleared(best,i) ? 'passed' : 'played'
      tile.setAttribute('aria-label', label + ', ' + (best == null ? 'unplayed' : best + ' out of 100'))
    })
    get('scoreRecent').replaceChildren(...view.recent.map(round => {
      const row = document.createElement('li')
      const date = new Date(round.completedAt)
      const title = element('b', 'Level ' + round.levelId)
      if (Number.isFinite(+date)) title.append(element('time', dateFormat.format(date)))
      const detail = element('span', round.hits + '/' + round.total + ' hits · Best combo ' + round.bestStreak)
      row.append(title, detail, element('strong', String(round.score)))
      return row
    }))
    get('noRounds').hidden = loading || view.recent.length > 0

    picker.value = String(level)
    picker.disabled = loading
    get('levelBest').textContent = String(bests[level - 1] ?? '—')
    form.hidden = !online || !signedIn
    const currentName = signedIn ? profile?.displayName ?? '' : ''
    if (currentName !== savedName || !signedIn) {
      savedName = currentName
      name.value = savedName
      resetError()
    }
    name.readOnly = loading
    button('hideScores').hidden = !listed
    button('listScores').textContent = listed ? 'Save name' : 'Join Top 10'
    get('nameHelp').textContent = listed ? 'Your nickname and top scores are public.' :
      'Joining makes your nickname and qualifying scores public on all levels.'
    const entries = online ? view.entries.slice(0, 10) : []
    get('leaderEntries').replaceChildren(...entries.map(entry => {
      const row = document.createElement('li')
      const player = element('b', entry.displayName)
      player.dir = 'auto'
      row.dataset.you = String(entry.isYou)
      if (entry.isYou) player.append(element('small', 'You'))
      row.append(element('span', String(entry.rank)), player, element('strong', String(entry.score)))
      return row
    }))
    get('noEntries').hidden = loading || entries.length > 0 || !!view.message
    get('noEntries').textContent = online ? 'No public scores yet for Level ' + level + '.' :
      'Top 10 is unavailable offline. You can still track your personal bests.'
  }
  return { render }
}
