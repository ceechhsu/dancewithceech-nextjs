import { mountNotifications } from './notifications'
import { createChallenges } from './challenges'
import type { MatchView } from '../src/lib/beatfirst-duels'
import { initializeGoogleAnalytics } from '../src/lib/analytics/client'
import { advanceRound, LEVEL, summarize, tapRound } from '../src/components/beatfirst-preview/engine'
import { createCast } from './cast'
import { StudioAudio } from './audio'
import { activeNote, COLUMNS, dancerFrame, ROUND_BEATS } from './round'
import { startPlay, endPlay } from './activity'
import { chart, lessons, guestLimit, target, cleared, passed, recordBest, slotAt } from './lessons'
import { canPlay, resumeLevel } from './access'
import { drawReview, enableReview, onPress, stopTip } from './review'
import { createRecords, SessionCheckError } from './scores'
import { setupMilestone } from './milestone'
import { assets } from './assets'
import { setupTutorial } from './tutorial'

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const live = ['dancewithceech.com','www.dancewithceech.com'].includes(location.hostname)
function trackRound(event:string,levelId:number) {
  if (!live) return
  const page=window as Window & {gtag?:(command:string,event:string,data:{level_id:number})=>void}
  page.gtag?.('event',event,{level_id:levelId})
}
const audio = new StudioAudio()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const stage = $('stage'), pad = $('pad'), play = $<HTMLButtonElement>('play')
const canvas = $<HTMLCanvasElement>('dancer')
const help=$<HTMLDialogElement>('helpPanel')
const closeResults=$<HTMLButtonElement>('closeResults')
const continueSignIn=$<HTMLButtonElement>('continueSignIn')
const unlockLevel=$<HTMLButtonElement>('unlockLevel')
const levelThreePrompt=$<HTMLDialogElement>('levelThreePrompt')
const saveAndContinue=$<HTMLButtonElement>('saveAndContinue')
const RESULT_COOLDOWN_MS=500
const cast=createCast(canvas)
const tutorial=setupTutorial()
const scores=$<HTMLDialogElement>('scoresPanel')
const scoresButton=$<HTMLButtonElement>('best')
scoresButton.disabled=true
const milestone=setupMilestone(audio)
const introBoard=$<HTMLDialogElement>('introBoard')
const challenge=$<HTMLButtonElement>('challenge')
let match:MatchView|null=null,returnLevel=0
let notices:ReturnType<typeof mountNotifications>|undefined
const modalOpen=()=>notices?.isOpen()||challenges.isOpen()||introBoard.open||levelThreePrompt.open||help.open||cast.picker.open||tutorial.isOpen()||scores.open||milestone.isOpen()
let taps:number[]=[]
const records=createRecords(updated=>{
  bests=updated
  if(!loaded) return
  attachBell()
  if(phase==='ready' && !available(level)) {
    select(resume())
    ready(undefined,false)
  } else refreshLevels()
})
const challenges=createChallenges({
  current:()=>level+1,owner:records.owner,changed:()=>notices?.refresh(),
  signIn:id=>{void records.challengeLogin(id).then(redirecting=>{
    if(!redirecting && challenges.isOpen())$('matchError').textContent='If sign-in didn’t open, please try again.'
  })},
  play:m=>{
    if(!m.token||!records.signedIn()||isActive())return
    stopTip()
    document.body.classList.remove('guestPass','milestonePassed')
    returnLevel=level
    match=m
    document.body.classList.add('inMatch')
    select(m.level-1)
    ready()
  }
})
function attachBell(){
  const owner=records.owner()
  if(!owner)return
  const name=records.nickname() || 'My scores'
  function label(button:HTMLButtonElement){
    button.title=name
    button.setAttribute('aria-label','Open my scores')
    button.textContent=records.nickname()?.slice(0,1).toUpperCase() || 'Me'
  }
  if(notices){
    const existing=document.querySelector<HTMLButtonElement>('.bf-avatar')
    if(existing)label(existing)
    return
  }
  const root=document.createElement('div')
  root.className='bf-account'
  document.querySelector('header .actions')!.append(root)
  notices=mountNotifications(root,owner,{
    open:challenges.open,
    onUpdate:challenges.sync,
    paused:()=>isActive()||!!match
  })
  const avatar=document.createElement('button')
  avatar.type='button'
  avatar.className='bf-avatar'
  label(avatar)
  avatar.onclick=()=>scoresButton.click()
  root.append(avatar)
}
function exitMatch(){
  match=null
  document.body.classList.remove('inMatch')
  select(returnLevel)
  ready()
}
challenge.onclick=()=>{
  if(!loaded||isActive()||modalOpen()||phase==='results'&&closeResults.disabled)return
  stopTip()
  if(match){exitMatch();return}
  challenges.open()
}
let bests=records.bests()
// The one-time sign-in marker has been removed before the page view.
if (live) initializeGoogleAnalytics()
const available=(index:number):boolean=>match?index===match.level-1:canPlay(bests,index,records.signedIn()) &&
  (records.signedIn() || index===0 || records.hasFirstProof())
const resume=()=>records.signedIn() || records.hasFirstProof() ? resumeLevel(bests,records.signedIn()) : 0
let level=resumeLevel(bests,records.signedIn()), track=lessons[level], round=chart(level)
let beatMs = 60_000 / track.bpm
let generation=0, muted=false, lastSlot=-99, lastHit=-1
let clearAt=-Infinity, animation=0, loaded=false, demonstrated=false, won=false
let phase: 'ready'|'loading'|'demo'|'countin'|'playing'|'results' = 'ready'
const isActive = () => phase!=='ready' && phase!=='results'
const file = () => assets+'audio/'+track.audioId+'.mp3'
const report = (message:string) => { $('status').textContent = message }

function show(next:typeof phase) {
  phase = next
  challenge.disabled=!loaded||next!=='ready'
  challenge.textContent=match?'Leave challenge':'Challenge a friend'
  scoresButton.disabled=next!=='ready' || !loaded
  document.body.dataset.state = next
  if (!isActive()) document.body.classList.remove('listening')
  document.body.classList.toggle('active',isActive())
  document.body.classList.toggle('practice',next==='countin'||next==='playing')
}
$('levelTotal').textContent=String(lessons.length)
const levels = lessons.map((song,i)=>{
  const b = document.createElement('button')
  b.dataset.level = String(i+1)
  b.innerHTML=`<img alt="" src="${assets}cover-${song.sourceIndex}.webp"><strong>${i+1}</strong><svg><use/></svg>`
  b.addEventListener('click',()=>{
    if (phase!=='ready' || !loaded || !available(i) || i===level) return
    select(i)
    ready()
  })
  $('levels').append(b)
  return b
})
const slots = Array.from({length:8},(_,i)=>{
  const el=document.createElement('span')
  el.dataset.slot=String(i)
  el.textContent=i%2?'·':String(1+i/2)
  $('pattern').append(el)
  return el
})
function refreshLevels() {
  $('passMark').textContent=match?'Private · Round '+match.round:loaded ? target(level)+'/100 to pass' : 'Loading target…'
  $('playRules').textContent=(guestLimit()===2
    ? 'Play Levels 1 and 2 as a guest. Sign in with Google for Level 3.'
    : 'Play Level 1 as a guest. Sign in with Google for Level 2.') +
    ' Score '+target(0)+' on Level 1, '+target(1)+' on Level 2, '+target(2)+' on Levels 3–4, '+
    target(4)+' on Levels 5–6, '+target(6)+' on Levels 7–8 and '+target(8)+' from Level 9 on. Extra taps lower your score.'
  unlockLevel.textContent='Sign in to save progress and play Level '+(guestLimit()+1)
  $('record').textContent=String(bests[level]??'—')
  levels.forEach((b,i)=>{
    const open=available(i)
    const done=cleared(bests[i],i)
    b.disabled=!open || phase!=='ready' || !loaded
    b.setAttribute('aria-pressed',String(level===i))
    const lock=records.signedIn() || i<guestLimit()?'locked':'locked, sign in and pass earlier levels'
    b.setAttribute('aria-label',`Level ${i+1}, ${lessons[i].title}, ${lessons[i].beats} beats, ${!open?lock:done?'passed': 'open'}`)
    b.dataset.locked=String(!open)
    b.querySelector('use')!.setAttribute('href',!open?'#lock':done?'#check':'#eq')
  })
}
const rail = $('levels')
function railButtons() {
  $<HTMLButtonElement>('previousLevels').disabled=rail.scrollLeft<2
  $<HTMLButtonElement>('nextLevels').disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2
}
function centerLevel() {
  if (!rail.clientWidth) return
  rail.scrollLeft=levels[Math.max(0,level-2)].offsetLeft
  railButtons()
}
rail.addEventListener('scroll',railButtons,{passive:true})
new ResizeObserver(centerLevel).observe(rail)
for (const [i,button] of [$('previousLevels'),$('nextLevels')].entries()) {
  button.addEventListener('click',()=>{
    rail.scrollBy({left:(i===0?-1:1)*(levels[1].offsetLeft-levels[0].offsetLeft)*3,behavior:reduced.matches?'auto':'smooth'})
  })
}
function summaryLabel() {
  return track.beats>ROUND_BEATS ? '32 beats · Repeat 8×' : 'Repeat 4×'
}
function playHint() {
  if (track.offsets[0]===1) return 'After 4 clicks, rest on 1. Start on 2.'
  return `After 4 clicks, repeat the pattern ${track.masks.length} times.`
}
function clearSlots(bar=0) {
  const mask=track.masks[bar]
  const spoken=Array.from(mask,(bit,i)=>bit==='1'?(i%2?'and':String(i/2+1)):i%2?'':'rest').filter(Boolean)
  $('pattern').setAttribute('aria-label','Tap '+spoken.join(' ')+'. '+track.hint)
  slots.forEach((el,i)=>{
    const target = mask[i]==='1'
    if (i%2) el.textContent=target?'&':'·'
    el.className=target?'target':i%2?'space':'rest'
    el.dataset.target=String(target)
  })
}
function select(i:number) {
  if (!available(i)) return
  level=i
  track=lessons[i]
  round=chart(level)
  beatMs=60_000/track.bpm
  demonstrated=false
  document.body.dataset.level=String(i+1)
  const endurance=track.beats>ROUND_BEATS
  document.body.classList.toggle('endurance',endurance)
  document.querySelector('.studioNo')!.textContent=endurance?'Los Angeles':'Studio 01'
  document.querySelector('.mobileName')!.textContent=endurance?'Los Angeles':'BeatFirst V2'
  stage.setAttribute('aria-label',endurance?'Los Angeles dance terrace overlooking the Hollywood sign':'Dance studio')
  if(!match && i===11) milestone.prepare()
  $('levelNo').textContent = String(i+1)
  $<HTMLImageElement>('sleeve').src = assets+'cover-'+track.sourceIndex+'.webp'
  $('now').textContent = track.title
  $('tempo').textContent = `${track.style} · ${track.bpm} BPM`
  $('phraseName').textContent=track.name
  cast.selectMove(track.motionKey,track.move,endurance)
  centerLevel()
  clearSlots()
  refreshLevels()
  audio.prepare(file())
}
function action(label:string,icon:string) {
  $('playLabel').textContent=label
  document.getElementById('playIcon')!.setAttribute('href','#'+icon)
}
function ready(message?:string,focus=true) {
  stage.querySelector('.burst')?.remove()
  show('ready')
  $('judgment').textContent=''
  $('count').textContent=round.notes.length+' taps'
  $('repeat').textContent=summaryLabel()
  centerLevel()
  $('hint').textContent=message || (demonstrated ? playHint() : track.hint)
  unlockLevel.hidden=!records.canSavePass() || !!message
  $('hint').hidden=!unlockLevel.hidden
  $('listen').hidden=!demonstrated
  play.disabled=!loaded
  action(demonstrated?'Play Level '+(level+1):muted?'Watch pattern':'Hear pattern',demonstrated?'go':'eq')
  refreshLevels()
  clearSlots()
  cast.idle()
  if (focus) play.focus({preventScroll:true})
}
for (let i=0;i<12;i++) {
  const el = document.createElement('i')
  el.style.cssText = `--x:${(i*73+12)%96}%;--y:${16+i*9%47}%;--delay:-${i*.44}s`
  document.querySelector('.particles')!.append(el)
}

function hitGlow() {
  if (reduced.matches) return
  const wave = $('wave')
  const light = document.querySelector('.light')!
  for (const el of [wave, light]) el.getAnimations().forEach(a=>a.cancel())
  wave.animate([{opacity:.93,transform:'scale(.83)'},{opacity:0,transform:'scale(1.29)'}],{duration:beatMs*.85,easing:'ease-out'})
  light.animate([{opacity:.44},{opacity:0}],beatMs*.6)
}

function feedback(text:string, time:number, positive=false) {
  const el = $('judgment')
  el.textContent = text
  el.style.color = positive ? '#ffe083' : '#fff2ee'
  clearAt = time + beatMs * .83
  if (!reduced.matches) {
    el.getAnimations().forEach(a=>a.cancel())
    el.animate([{transform:'translateY(6px) scale(.83) skewX(-9deg)'},{transform:'translateY(0) scale(1) skewX(-9deg)'}],
      {duration:125,easing:'ease-out'})
  }
}


function catchUp(time:number) {
  const advanced = advanceRound(round,time)
  if (advanced===round) return
  round=advanced
  feedback('Miss',time)
  $('streak').textContent='0'
}

function dance(time:number) {
  const demo=phase==='demo'
  const {row,column,pose} = dancerFrame(round,time,demo)
  const index=activeNote(round,time)
  canvas.dataset.pose=pose
  canvas.dataset.row=String(row)
  if (pose==='accent' || (pose==='rest' && (demo || round.notes[index]?.status==='hit'))) {
    // Sample the original performance between tracked poses. A written
    // rest lets the step flow through without creating a new accent.
    const frame=row*COLUMNS+column
    const phase=Math.max(0,Math.min(1,time/beatMs*COLUMNS-frame))
    cast.draw(frame+(reduced.matches?0:phase))
    if (pose==='accent' && index !== lastHit) {
      lastHit=index
      hitGlow()
    }
  } else if (time>=0 && pose==='groove' && round.notes[index-1]?.status==='hit') {
    const frame=Math.max(0,Math.round(round.notes[index].atMs/beatMs*COLUMNS)-1)
    cast.draw(frame)
  } else {
    const position=time/beatMs
    cast.idle(reduced.matches ? .5 : position-Math.floor(position))
  }
}

// The same subdivision clock drives the demonstration, the visible phrase,
// the target ring and the tracked choreography. The count-in has four separate quarter clicks.
function pulse(time:number) {
  const demo=phase==='demo'
  const position=time/beatMs
  const slot=Math.floor(position*2+1e-8)
  const {bar,index,target}=slotAt(track,position)
  const first=position<0
  const half=position-Math.floor(position*2)/2
  const due=first ? !demo && position>=-4 && (position-Math.floor(position))*beatMs<105 :
    target && half*beatMs<125
  if (lastSlot!==slot) {
    if (!first && Math.floor(lastSlot/8)!==bar) {
      clearSlots(bar)
    }
    lastSlot=slot
    if (first && !demo) {
      $('cue').textContent=position<-4?'•••':String(Math.floor(position)+5)
      const entry=track.offsets[0]===1?'Rest on 1. Start on 2.':'Start on the next beat'
      $('prompt').textContent=position>=-1?entry: muted?'Watch four counts':'Listen for four clicks'
    } else if (!first) {
      if (demo) {
        $('judgment').textContent = target ? (index%2?'&':String(index/2+1)) : index%2?'':'Rest'
      } else {
        $('count').textContent=`Beat ${Math.floor(position)+1} / ${track.beats}`
        $('repeat').textContent=`Repeat ${bar+1} of ${track.masks.length}`
        $('prompt').textContent=track.hint
        $('cue').textContent=(target || track.sourceIndex===0)?'Tap':index%2?'·':'Rest'
      }
    }
  }
  slots.forEach((el,i)=>{
    const current=!first && index===i
    el.classList.toggle('pulse',current && target && half*beatMs<182)
    el.classList.toggle('cursor',current)
    if (!demo && !first) {
      const noteIndex=track.noteAtSlot[bar*8+i]
      const status=round.notes[noteIndex]?.status
      el.classList.toggle('hit',status==='hit')
      el.classList.toggle('miss',status==='miss')
    }
  })
  if (demo) return
  pad.classList.toggle('pulse',due)
  // Travel between consecutive targets, including the long gaps over rests.
  const indexNow=activeNote(round,time)
  const next=round.notes[indexNow+1]?.atMs
  const start=round.notes[indexNow]?.atMs??-beatMs
  const approach=$('approach')
  if (next!=null && time>=start && !reduced.matches) {
    const travel=(time-start)/(next-start)
    approach.style.transform=`scale(${1+.40*(1-travel)})`
    approach.style.opacity=String(.28+.72*travel)
  } else approach.style.opacity='0'
}
function tick() {
  if (!isActive() || phase==='loading') return
  if (audio.interrupted || document.hidden) return cancel('Round interrupted. Try again when ready.')
  const time=audio.elapsedMs()
  if (phase==='demo') {
    if (time>=track.demoBars*4*beatMs) {
      audio.stop()
      demonstrated=true
      ready()
      report('Demo complete. Press Play to try it or listen again.')
      return
    }
  } else {
    catchUp(time)
    if (time>=0 && phase==='countin') { show('playing'); if(!match)startPlay(level+1) }
    if (time>=round.durationMs) return finish()
    if (time>clearAt && $('judgment').textContent) $('judgment').textContent=''
  }
  pulse(time)
  dance(time)
  animation=requestAnimationFrame(tick)
}
function tap() {
  if (phase !== 'playing' && phase !== 'countin') return
  const time = audio.elapsedMs()
  if (audio.interrupted || time < -LEVEL.windowMs || time >= round.durationMs) return
  if (taps.length>=250) return cancel('Too many taps. Try again on the gold counts.')
  taps.push(time)
  catchUp(time)
  const result = tapRound(round,time)
  round = result.round
  $('streak').textContent=String(round.streak)
  if (result.feedback) feedback(result.feedback,time,result.feedback==='Perfect')
  if (!reduced.matches) pad.querySelector('.drum')!.animate([{transform:'scale(.94)'},{transform:'scale(1)'}],110)
}


async function begin(demo:boolean) {
  if (!loaded || phase!=='ready' || modalOpen() || !available(level) || (!demo && !demonstrated)) return
  stage.querySelector('.burst')?.remove()
  if(records.needsRefresh()) { await records.refresh(); ready('Level rules updated. Press play when ready.'); return }
  if(!match && !demo && records.needsChoice()) {
    introBoard.showModal()
    return
  }
  const id=++generation
  round=chart(level)
  taps=[]
  lastHit=-1
  lastSlot=-99
  clearAt=-Infinity
  $('judgment').textContent=''
  $('judgment').style.color=''
  $('streak').textContent='0'
  $('cue').textContent='•••'
  $('count').textContent=demo?'Demo':'Count-in'
  $('repeat').textContent=demo?'Follow the gold':summaryLabel()
  $('prompt').textContent='Listen for four clicks'
  $('hint').textContent=demo && track.sourceIndex===0?'Watch once. You’ll tap after the demo.':track.hint
  $('hint').hidden=false
  unlockLevel.hidden=true
  $('approach').style.opacity='0'
  $('listen').hidden=true
  pad.classList.remove('pulse')
  play.disabled=true
  clearSlots()
  action(demo?(muted?'Watch the pattern':'Listen to the pattern'):'Get ready…','eq')
  document.body.classList.toggle('listening',demo)
  show('loading')
  refreshLevels()
  const timeout=window.setTimeout(()=>{
    if (phase==='loading' && generation===id) cancel('Music took too long. Check your connection.')
  },15000)
  try {
    const access=(match||level>0) && records.signedIn() ? records.checkSession() : undefined
    if (demo) await audio.demo(track.bpm,track.demoOffsets,access)
    else await audio.start(file(),track.bpm,access,track.beats)
    if (generation!==id) return
    if (document.hidden) return cancel('Start again when ready.')
    show(demo?'demo':'countin')
    if (!demo) { pad.focus({preventScroll:true}); trackRound('beatfirst_v2_start',level+1) }
    report(demo?'Pattern demo. Watch the counts.':playHint())
    tick()
  } catch (error) {
    if (generation===id) cancel(error instanceof SessionCheckError ? error.message : 'Couldn’t start the audio. Tap to try again.')
  } finally { clearTimeout(timeout) }
}
function cancel(message?:string) {
  if (!isActive()) return
  if(!match && phase==='playing') endPlay(Math.min(round.durationMs,audio.elapsedMs()))
  generation++
  cancelAnimationFrame(animation)
  audio.stop()
  ready(message)
  report(message||'Stopped.')
}
function finish() {
  audio.stop()
  if(match){
    const played=match
    exitMatch()
    challenges.finish(played,taps)
    return
  }
  bests=records.bests()
  const result=summarize(round)
  const prior=bests[level]
  won=passed(result.score,level)
  const improved=prior!==undefined && result.score>prior
  bests=recordBest(bests,level,round)
  const {score,hits,total,bestStreak}=result
  records.save({levelId:level+1,score,hits,total,bestStreak},taps,endPlay(round.durationMs,score))
  show('results')
  trackRound('beatfirst_v2_complete',level+1)
  refreshLevels()
  if (round.notes[round.notes.length-1].status==='hit') cast.draw(track.beats*COLUMNS-1)
  else cast.idle()
  $('judgment').textContent=''
  $('score').textContent=String(result.score)
  $('hits').textContent=`${result.hits}/${result.total}`
  $('longest').textContent=String(result.bestStreak)
  $('extras').textContent=String(result.extraTaps)
  $('outcome').textContent=`Level ${level+1} · ${improved?'New best':'Timing score'}`
  const final=level===lessons.length-1
  const guestWin=won && !records.signedIn() && level+1===guestLimit()
  const bridge=won && level===11
  closeResults.setAttribute('aria-label',bridge?'Continue to Level 13':'Continue')
  document.body.classList.toggle('milestonePassed',bridge)
  // Guests see their score and timing review before the Level 3 invitation.
  continueSignIn.hidden=!guestWin || level===1 || !records.canSavePass()
  document.body.classList.toggle('guestPass',!continueSignIn.hidden)
  continueSignIn.disabled=true
  if(guestWin) {
    $('finish').textContent='Level '+(level+1)+' passed!'
    $('tip').textContent='Sign in to continue to Level '+(level+2)+'.'
  } else if(bridge) {
    $('finish').textContent='Level 13 unlocked!'
    $('tip').textContent='Ready to hold the rhythm for 32 beats?'
  } else {
    $('finish').textContent=won ? final?'Studio complete!':cleared(prior,level)?'Level passed!':`Level ${level+2} unlocked!` : 'Try again'
    $('tip').textContent=won ? final?`All ${lessons.length} levels cleared!`:`Up next · ${lessons[level+1].title}` : `Score ${target(level)} to pass`
  }
  drawReview(round, muted)
  // Leave Play disabled and move focus to the score, never to another action.
  closeResults.disabled=true
  if(won && !bridge) {hitGlow();celebrate()}
  report(`Timing score ${result.score} out of 100. ${result.hits} taps hit. ${$('finish').textContent} Choose Continue when ready.`)
  $('results').focus({preventScroll:true})
  if (bridge) milestone.play(muted, reduced.matches)
  // This runs in the final gameplay frame. Count the full cooldown from
  // the first painted score, so celebration layout can't shorten the pause.
  requestAnimationFrame(()=>{
    window.setTimeout(()=>{
      // Let the pulse start only when the player can see the button.
      const enableContinue=()=>{ closeResults.disabled=false }
      if (milestone.isOpen()) $('milestone').addEventListener('close',enableContinue,{once:true})
      else enableContinue()
      continueSignIn.disabled=continueSignIn.hidden
      scoresButton.disabled=false
      challenge.disabled=false
      enableReview()
    },RESULT_COOLDOWN_MS)
  })
}

function dismissResults() {
  if (phase!=='results' || closeResults.disabled) return
  const invite=won && level===1 && guestLimit()===2 && records.canSavePass()
  closeResults.disabled=true
  stopTip()
  document.body.classList.remove('guestPass','milestonePassed')
  const advance=won && available(level+1)
  if (advance) select(level+1)
  ready()
  if (!advance) action(`${won?'Replay':'Retry'} Level ${level+1}`,'again')
  report(`Level ${level+1} ready. ${$('playLabel').textContent}.`)
  if(invite) levelThreePrompt.showModal()
}

onPress($<HTMLButtonElement>('playWithChoice'),()=>{
  if(!introBoard.open)return
  records.chooseVisibility($<HTMLInputElement>('firstListed').checked)
  introBoard.close()
  void begin(false)
})
onPress(closeResults,dismissResults)
onPress($<HTMLButtonElement>('keepPracticing'),()=>levelThreePrompt.close())
onPress(saveAndContinue,async()=>{
  if(!levelThreePrompt.open) return
  saveAndContinue.disabled=true
  levelThreePrompt.close()
  try { await records.continueWithGoogle() }
  finally { saveAndContinue.disabled=false }
})
for(const button of [continueSignIn,unlockLevel]) onPress(button,async()=>{
  if(button.hidden || modalOpen() || (phase!=='ready' && phase!=='results')) return
  stopTip()
  if(button===unlockLevel && guestLimit()===2 && records.canSavePass()) {
    levelThreePrompt.showModal()
    return
  }
  records.open(level+1)
})
onPress(scoresButton,()=>{
  if(isActive() || modalOpen() || (phase==='results' && closeResults.disabled)) return
  stopTip()
  records.open(level+1)
})
function celebrate() {
  if (reduced.matches) return
  const box = document.createElement('div')
  box.className='burst'
  stage.append(box)
  for(let i=0;i<28;i++) {
    const el = document.createElement('i')
    el.textContent = i%3 ? '✦' : '♪'
    el.style.cssText=`position:absolute;left:${i%2?66:30}%;top:65%;font-size:${12+i%4*4}px;color:${['#ffe27b','#ff9be4','#fff9de','#a4fbed'][i%4]}`
    box.append(el)
    const x = (i%2?1:-1)*(12+Math.random()*120)
    const y = -40-Math.random()*160
    el.animate([{opacity:0},{opacity:1,transform:`translate(${x*.7}px,${y}px) rotate(24deg)`,offset:.58},
    {opacity:0,transform:`translate(${x}px,${y+40}px) rotate(70deg)`}],{duration:900,delay:i*11,fill:'both'})
  }
  setTimeout(()=>box.remove(),1300)
}

function primary() {
  if (play.disabled || phase!=='ready' || modalOpen()) return
  if (play.dataset.error) return location.reload()
  void begin(!demonstrated)
}
$('sound').addEventListener('click',()=>{
  muted=!muted
  if (muted) stopTip()
  audio.setMuted(muted)
  if(phase==='demo') action(muted?'Watch the pattern':'Listen to the pattern','eq')
  if(phase==='ready' && loaded && !demonstrated) action(muted?'Watch pattern':'Hear pattern','eq')
  $('sound').setAttribute('aria-pressed',String(muted))
  $('sound').setAttribute('aria-label',muted?'Turn sound on':'Mute sound')
})
$('stop').addEventListener('click',()=>cancel())
$('listen').addEventListener('click',()=>begin(true))
$('help').addEventListener('click',()=>help.showModal())
for (const id of ['close','understood']) $(id).addEventListener('click',()=>help.close())
play.addEventListener('click',primary)
for (const area of [stage,$('live'),$('phrase')]) {
  area.addEventListener('pointerdown',e=>{
    if (!isActive() || !e.isPrimary || e.button!==0) return
    e.preventDefault()
    tap()
  })
}
pad.addEventListener('click',e=>{ if (e.detail===0) tap() })
document.addEventListener('keydown',e=>{
  if (modalOpen()) return
  if (phase==='results') {
    if (e.key==='Escape' && !e.repeat) dismissResults()
    if (e.code==='Space' && (e.repeat || !document.activeElement?.matches('#closeResults, #results button'))) e.preventDefault()
    return
  }
  if (e.key==='Escape') return cancel()
  if (e.code!=='Space' || e.ctrlKey || e.altKey || e.metaKey) return

  const focused=document.activeElement
  if (focused instanceof HTMLButtonElement && focused!==play && focused!==pad && !levels.includes(focused)) return
  e.preventDefault()
  if (e.repeat) return
  if (isActive()) tap()
  else if (phase==='ready') primary()
})
document.addEventListener('visibilitychange',()=>{ if (document.hidden) { stopTip(); cancel('Stopped. Start again when ready.') } })
window.addEventListener('pagehide',()=>{ stopTip(); cancel() })
window.addEventListener('pageshow',e=>{ if(e.persisted) location.reload() })
select(level)
async function init() {
  try {
    await Promise.all([cast.load(),records.refresh()])
    const restored=resume()
    if(restored!==level) select(restored)
    loaded=true
    ready(undefined,false)
    attachBell()
    if(challenges.invitation)challenges.open(challenges.invitation)
    else tutorial.offer(bests.length>0)
  } catch {
    $('hint').textContent='Dance moves couldn’t load. Check your connection.'
    report('Dance moves couldn’t load. Select Reload to try again.')
    $('playLabel').textContent='Reload'
    play.disabled=false
    play.dataset.error='true'
  }
}
init()
