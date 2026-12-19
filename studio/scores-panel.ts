import type { TieNotice } from '../src/lib/beatfirst-studio-service'
import { createPodium, podiumMarkup } from './podium'
import { assets } from './assets'
import { lessons, cleared, guestLimit } from './lessons'

export type ScoresView = {
  notice?: TieNotice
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
  dismiss: (id:string) => void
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
        <button type="button" id="topTab" role="tab" aria-selected="false" aria-controls="scoreTop" tabindex="-1"><svg aria-hidden="true"><use href="#cup"/></svg> Top 10</button>
      </div>
    </div>
    <div id="scoresBody">
      <div id="tieAlert" hidden>
        <h3 id="tieHeading"></h3><p id="tieReason"></p>
        <div class="row"><button id="viewTie">View Top 10</button><button id="dismissTie">Dismiss</button></div>
      </div>
      <label class="boardToggle guestBoard" id="guestChoice" hidden><input id="scoresListed" type="checkbox" checked><span>New player? Show my qualifying scores in the public Top 10 under a random nickname.<small>Edit your nickname or hide scores anytime in Scores → Top 10.</small></span></label>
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
        ${podiumMarkup}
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
    panel.classList.toggle('viewTop',index===1)
    button('viewTie').hidden=index===1 && get('viewTie').dataset.here==='true'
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

  const renderPodium = createPodium(panel, actions)
  const tiles = lessons.map((song, index) => {
    const label = 'Level ' + (index + 1)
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

  panel.addEventListener('close', () => { body.scrollTop = 0 })

  function render(view: ScoresView) {
    const { bests, attemptCount, online, signedIn, loading } = view
    const rewards = view.rewards
    get('accountRewards').hidden = !signedIn || !rewards
    if (rewards) {
      get('rhythmPoints').textContent = rewards.points.toLocaleString()
      get('dayStreak').textContent = String(rewards.streak)
      get('bestStreak').textContent = String(rewards.best)
      get('dailyBonus').textContent = (rewards.restarted ? 'Welcome back! Your streak restarted. ' : '') +
        (rewards.awarded ? '+25 points for today’s check-in.' : 'Daily bonus collected. Come back tomorrow!')
    }
    const notice=view.notice
    get('tieAlert').hidden=!notice
    if (notice) {
      const next=notice.priorRank+1
      get('tieHeading').textContent='Level '+notice.levelId+' · You moved from #'+notice.priorRank+' to #'+next
      get('tieReason').textContent='Your best is still '+notice.score+'. Another player matched it more recently and moved ahead. Play again and match your best to move ahead of the tie.'
      button('dismissTie').disabled=button('viewTie').disabled=loading
      button('dismissTie').onclick=()=>actions.dismiss(notice.id)
      button('viewTie').onclick=()=>{
        select(1)
        actions.level(notice.levelId)
        button('topTab').focus()
      }
      button('viewTie').dataset.here=String(view.level===notice.levelId)
      button('viewTie').hidden=view.level===notice.levelId && panel.classList.contains('viewTop')
    }
    panel.classList.toggle('hasAccount',signedIn)
    get('guestChoice').hidden=!online||signedIn
    get('guestNote').hidden = !online || signedIn
    get('guestInfo').textContent = view.canSavePass
      ? 'Sign in to save your passes. Guest rounds stay off the Top 10.'
      : guestLimit()===2 ? 'Play Levels 1 and 2 as a guest. Sign in to continue to Level 3.' : 'Play Level 1 as a guest. Sign in to save your scores and play Levels 2–24.'
    button('scoreSignIn').hidden = !online || signedIn
    button('scoreSignOut').hidden = !signedIn
    button('refreshScores').hidden = !online
    for (const id of ['refreshScores', 'scoreSignIn', 'scoreSignOut']) {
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

    renderPodium(view)
  }
  return { render, select }
}
