import { assets } from './assets'
import { lessons } from './lessons'
import { normalizeDisplayName } from '../src/components/beatfirst-preview/leaderboard-model'
import { randomNickname } from './nickname'
import type { ScoresView } from './scores-panel'

const colors = ['#ffc24d','#c6a4ff','#ff907e','#68dffc','#ef9fde','#9faaff','#fbd477','#bbeb78','#fd9489','#c6a3fe','#94c7fa','#70f0ce']
function face(label:string, mine:boolean) {
  let n = 0
  for (const c of label) n = (n*31+c.charCodeAt(0)) % (colors.length-1)
  if (mine) n = colors.length-1
  const faces=['M12 20l5 2-5 2m16-4-5 2 5 2M17 27q3 4 6 0','M12 22q2-5 5 0m6 0q2-5 5 0M16 26q4 5 8 0','M14 20v3m9-1h5M17 26q3 5 7 0','M14 21v2m12-2v2m-8 4h4','M12 22h5m6 0h5M18 27q2 2 4 0']
  const node = document.createElement('span')
  // Only fixed colors and artwork enter this SVG.
  node.innerHTML = '<svg class="beatFace" viewBox="0 0 40 40" aria-hidden="true" style="color:'+colors[n]+'"><circle fill="currentColor" cx="20" cy="20" r="20"/><path d="M1 25q18 13 38-1A20 20 0 0 1 1 25" fill="#301538" opacity=".14"/><path d="M6 22C4 0 36 0 34 22" stroke="#271630" stroke-width="3.1"/><rect x="3" y="18" width="6" height="11" rx="3" fill="#271630"/><rect x="31" y="18" width="6" height="11" rx="3" fill="#271630"/><path stroke="#271630" stroke-width="2.5" d="'+faces[n%faces.length]+'"/><path d="M12 11q6-6 14-2" stroke="white" opacity=".8" stroke-width="1.6"/></svg>'
  return node.firstElementChild!
}

export const podiumMarkup = `
  <div id="levelBanner">
    <button id="prevBoard" aria-label="Previous level"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
    <button id="pickBoard" aria-haspopup="dialog" aria-label="Choose a level">
      <span id="boardMeta"></span><strong id="boardTitle"></strong>
    </button>
    <button id="nextBoard" aria-label="Next level"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
  </div>
  <p id="tieRule">Tied score? The latest player to earn it ranks higher.</p>
  <p id="boardGuest" hidden>Guests can view the Top 10. Sign in to compete.</p>
  <div id="boardStatus" role="status"></div>
  <ol id="podium" aria-label="Top three"></ol>
  <ol id="leaderEntries" aria-label="Other top scores"></ol>
  <div class="row" id="boardSummary"><span>Your best <strong id="levelBest"></strong></span>
    <button id="editProfile" aria-haspopup="dialog"><span><small id="nameStatus"></small><b id="currentName"></b></span>
      <span class="editLabel"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4"/></svg>Edit</span>
    </button>
  </div>
  <dialog id="levelPicker" aria-labelledby="chooseLevel">
    <div class="row"><h3 id="chooseLevel">Choose a level</h3><button id="closeLevels" aria-label="Close levels"><svg><use href="#x"/></svg></button></div>
    <div id="boardLevels"></div>
  </dialog>
  <dialog id="profileEditor" aria-labelledby="profileTitle">
    <div class="row"><h3 id="profileTitle">Your Top 10 profile</h3><button id="closeProfile" aria-label="Close profile"><svg><use href="#x"/></svg></button></div>
    <form id="scoreProfile">
      <label for="publicName">Nickname</label>
      <div class="scoreNameEntry">
        <input id="publicName" type="text" autocomplete="off" autocapitalize="off" maxlength="20"
          spellcheck="false" aria-describedby="nameHelp nameError" required>
        <button id="shuffleName" type="button" title="Generate another nickname" aria-label="Generate another nickname"><svg viewBox="0 0 24 24"><path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3M14 9q2-3 4-3h3m-3-3 3 3-3 3"/></svg></button>
      </div>
      <p id="nameError" role="alert"></p>
      <p id="nameHelp">Edit your nickname anytime or shuffle for a random one. Keep your real name private.</p>
      <label class="boardToggle"><input id="shareScores" type="checkbox">Show my qualifying scores in the public Top 10</label>
      <p>Turn this off to hide your scores on every level. Your personal bests stay in My records.</p>
      <button type="submit" id="listScores">Save changes</button>
    </form>
  </dialog>`

function text(tag:string, value:string|number) {
  const el=document.createElement(tag)
  el.textContent=String(value)
  return el
}

function standing(player:ScoresView['entries'][number], top:boolean) {
  const row=document.createElement('li')
  const {displayName,score,isYou,rank}=player
  row.dataset.rank=String(rank)
  row.dataset.you=String(isYou)
  const name=text('b',displayName)
  name.title=displayName
  const number=text('span',rank)
  number.className='position'
  const points=text('strong',score)
  row.setAttribute('aria-label', 'Rank '+rank+', '+displayName+(isYou?', you':'')+', '+score+' points')
  if (top) {
    if (rank===1) {
      const crown=document.createElement('span')
      crown.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 6l5 4 4-7 4 7 5-4-2.5 12h-13zM6 21h12"/></svg>'
      row.append(crown.firstElementChild!)
    }
    row.append(face(displayName,isYou),name,points,number)
    if(isYou)number.append(text('small','You'))
  } else {
    row.append(number,face(displayName,isYou),name)
    if(isYou)row.append(text('small','You'))
    row.append(points)
  }
  return row
}

export function createPodium(panel:HTMLDialogElement, actions:{
  level:(n:number)=>void, profile:(name:string, listed:boolean)=>void
}) {
  const get=<T extends HTMLElement=HTMLElement>(id:string)=>panel.querySelector<T>('#'+id)!
  const button=(id:string)=>get<HTMLButtonElement>(id)
  const picker=get<HTMLDialogElement>('levelPicker')
  const editor=get<HTMLDialogElement>('profileEditor')
  const name=get<HTMLInputElement>('publicName')
  const listed=get<HTMLInputElement>('shareScores')
  let selected=1, savedName='', shared=false, saving=false
  const suggestion=randomNickname()
  const levels=lessons.map((track,i)=>{
    const btn=document.createElement('button')
    const cover=document.createElement('img')
    cover.alt=''
    cover.src=assets+'cover-'+track.sourceIndex+'.webp'
    const title=document.createElement('span')
    title.append(text('small','Level '+(i+1)),text('b',track.title))
    btn.append(cover,title)
    btn.onclick=()=>{ picker.close(); if (selected!==i+1) actions.level(i+1) }
    get('boardLevels').append(btn)
    return btn
  })
  button('prevBoard').onclick=()=>actions.level(selected===1?levels.length:selected-1)
  button('nextBoard').onclick=()=>actions.level(selected%levels.length+1)
  button('pickBoard').onclick=()=>{
    picker.showModal()
    levels[selected-1].focus()
    levels[selected-1].scrollIntoView({block:'nearest'})
  }
  button('closeLevels').onclick=()=>picker.close()
  button('closeProfile').onclick=()=>editor.close()
  panel.addEventListener('close',()=>{ picker.close(); editor.close() })
  const error=get('nameError')
  function resetError(){ error.textContent=''; name.removeAttribute('aria-invalid') }
  name.oninput=resetError
  button('editProfile').onclick=()=>{
    name.value=savedName
    listed.checked=shared
    resetError()
    editor.showModal()
    name.select()
  }
  button('shuffleName').onclick=()=>{ name.value=randomNickname(); resetError(); name.select() }
  get<HTMLFormElement>('scoreProfile').onsubmit=e=>{
    e.preventDefault()
    if(saving || !editor.open || button('listScores').disabled) return
    try { name.value=normalizeDisplayName(name.value) }
    catch(err) {
      name.setAttribute('aria-invalid','true')
      error.textContent=(err as Error).message
      name.focus()
      return
    }
    saving=true
    resetError()
    actions.profile(name.value,listed.checked)
  }
  return (view:ScoresView)=>{
    const {online,signedIn,loading,profile,level}=view
    const track=lessons[level-1]
    selected=level
    levels.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(level===i+1)))
    get('levelBanner').style.backgroundImage='linear-gradient(90deg,#180e2a55,#180e2acc 40%,#180e2acc 60%,#180e2a55),url("'+assets+'cover-'+track.sourceIndex+'.webp")'
    get('boardMeta').textContent='Level '+level+' · '+track.bpm+' BPM'
    get('boardTitle').textContent=track.title
    button('pickBoard').setAttribute('aria-label','Level '+level+', '+track.title+'. Choose a level')
    get('levelBest').textContent=String(view.bests[level-1]??'—')
    get('boardGuest').hidden=signedIn||!online
    for (const id of ['prevBoard','nextBoard','pickBoard','editProfile','shuffleName','listScores'])button(id).disabled=loading
    name.readOnly=listed.disabled=loading
    savedName=profile?.displayName??suggestion
    shared=!!profile?.listed
    get('editProfile').hidden=!online||!signedIn
    get('nameStatus').textContent=shared?'Public nickname':profile?'Scores hidden':'Private · Join Top 10'
    get('currentName').textContent=savedName
    if (saving && !loading) {
      saving=false
      if(profile && profile.displayName===name.value && shared===listed.checked)editor.close()
      else error.textContent=view.message||'Couldn’t save. Please try again.'
    }
    const entries=online?view.entries.slice(0,10):[]
    const podium=get('podium')
    podium.hidden=!entries.length
    podium.replaceChildren(...entries.slice(0,3).map(entry=>standing(entry,true)))
    while(entries.length && podium.childElementCount<3){
      const open=text('li','Open spot')
      open.append(text('span',podium.childElementCount+1))
      open.lastElementChild!.className='position'
      open.dataset.rank=String(podium.childElementCount+1)
      open.className='vacant'
      podium.append(open)
    }
    get('leaderEntries').replaceChildren(...entries.slice(3).map(entry=>standing(entry,false)))
    get('boardStatus').textContent=entries.length||loading||view.message?'':online?
      'No public scores yet for Level '+level+'.':'Top 10 is unavailable offline. You can still track your personal bests.'
  }
}
