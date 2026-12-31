// Shared by walk-in studios and the two-hand practice preview.
export const lessons=[
 {level:25,title:'Alternate',counts:'LRLR',track:13,tip:'Alternate hands on each beat.'},
 {level:26,title:'Finish together',counts:'LRLB',track:17,tip:'Alternate for three beats, then tap both on 4.'},
 {level:27,title:'Left lead',counts:'LLBB',track:21,tip:'Keep tapping left. Add the right on 3 and 4.'},
 {level:28,title:'Right lead',counts:'RRBB',track:18,tip:'Keep tapping right. Add the left on 3 and 4.'},
 // One bar of eighths: 1 & 2 & 3 & 4 &. A dash holds a silent half-beat.
 {level:29,title:'Left pulse',counts:'L-LRL-B-',track:19,tip:'Keep the beat with your left. Tap right on the & after 2 and together on 4.'},
 {level:30,title:'Right pulse',counts:'R-RLR-B-',track:15,tip:'Keep the beat with your right. Tap left on the & after 2 and together on 4.'},
 {level:31,title:'Left + pickup',counts:'L-LRL-BR',track:11,tip:'Keep the left pulse. Tap right after 2, both on 4, then right on the next &.'},
 {level:32,title:'Right + pickup',counts:'R-RLR-BL',track:24,tip:'Keep the right pulse. Tap left after 2, both on 4, then left on the next &.'},
 {level:33,title:'Left, then rest',counts:'LRLRL-BR',track:1,tip:'Start left. Skip the & after 3. Tap both on 4, then right.'},
 {level:34,title:'Right, then rest',counts:'RLRLR-BL',track:3,tip:'Start right. Skip the & after 3. Tap both on 4, then left.'},
 {level:35,title:'Full left lead',counts:'LRLRLRBR',track:10,tip:'Start left. Add right on the & after 3, tap both on 4, then right again.'},
 {level:36,title:'Full right lead',counts:'RLRLRLBL',track:9,tip:'Start right. Add left on the & after 3, tap both on 4, then left again.'}
]
const bars=8,pass=95
export const isTopRock=level=>level>=25&&level<=28
export const isTutting=level=>level>=29&&level<=32
export const isPartyMachine=level=>level>=33&&level<=36
const moveFor=level=>isTopRock(level)?'Top Rock':isTutting(level)?'Tutting':isPartyMachine(level)?'Party Machine':null
const clips=new Map()
const names={L:'Left',R:'Right',B:'Both'}
const hands=['L','R']

const division=counts=>counts.length/4
const beatLabel=t=>String(1+Math.floor(t%4))+(t%1?' &':'')
const plays=(mark,hand)=>mark==='B'||mark===hand

// Keep every time in quarter-note beats, including the half-beat pickups.
export function makeLanes(counts){
 const steps=division(counts)
 return hands.map(hand=>{
  const times=[...counts.repeat(bars)].flatMap((mark,i)=>plays(mark,hand)?[i/steps]:[])
  return {hand,steps,times,taps:[],points:times.map(()=>null),hits:times.map(()=>null),extras:new Set(),expired:0}
 })
}

// Shared by the demo and the audible cues. A chord is one sound.
export function barCues(counts){
 return [...counts].flatMap((mark,i)=>mark==='-'?[]:[{time:i/division(counts),mark}])
}

function pattern(counts){
 if(division(counts)===2){
  const marks=[...counts]
  return `<table class="hs-chart" aria-label="One bar, repeated eight times">
   <thead><tr><th scope="col">Tap</th>${marks.map((_,i)=>`<th scope="col">${i%2?'&amp;':1+i/2}</th>`).join('')}</tr></thead>
   <tbody>${hands.map(h=>`<tr data-side="${h}"><th scope="row">${names[h]}</th>${marks.map((c,i)=>
    `<td aria-label="${beatLabel(i/2)} ${plays(c,h)?'tap':'rest'}">${plays(c,h)?`<span>${h}</span>`:'·'}</td>`).join('')}</tr>`).join('')}</tbody>
  </table>`
 }
 return `<span class="hs-pattern" aria-label="${[...counts].map(c=>names[c]).join(', ')}">${[...counts].map((c,i)=>
  `<span class="hs-chip" data-side="${c}"><small>${i+1}</small>${names[c]}</span>`).join('')}</span>`
}

// Each hand is judged independently. Count an extra tap on a rest once,
// without turning a duplicate event on a correct note into a second hit.
export function recordTap(lane,u,judgeTap){
 const hit=judgeTap(lane.times,lane.points,u)
 if(hit){
  lane.taps.push(u)
  lane.points[hit.index]=hit.value
  lane.hits[hit.index]=hit
  return hit
 }
 const beat=Math.round(u*lane.steps)/lane.steps
 if(beat<0||beat>=bars*4||Math.abs(u-beat)>.4000000005||
    lane.times.includes(beat)||lane.extras.has(beat))return null
 lane.taps.push(u)
 lane.extras.add(beat)
 return {extra:true}
}
export function scoredPoints(lane){
 return lane.points.concat(Array(lane.extras.size).fill(0))
}

// Street studios use the player's real progress. The practice deep link can
// still switch among all twelve charts without changing the player's save.
export function handRoster(api){
 if(api.studio==null)return lessons
 const start=api.studio*4+1
 const set=lessons.filter(l=>l.level>=start&&l.level<start+4)
 if(set.length!==4||!Number.isInteger(api.studio))throw Error('Unknown two-hand studio')
 return set
}

export function openStudio(api){
 const {box,bests,trackFor,roundScore,judgeTap,timingCell}=api
 const get=id=>box.querySelector('#'+id)
 const integrated=api.studio!=null
 const roster=handRoster(api)
 const playable=l=>!integrated||api.canPlay(l.level-1)
 const passed=l=>integrated&&api.passed(l.level-1)
 const perfect=l=>integrated&&api.perfect(l.level-1)
 const title=integrated?moveFor(roster[0].level)+' Studio':'Two-hand studio'
 let current=roster.find(l=>l.level===api.level&&playable(l))||
  roster.find(l=>playable(l)&&!passed(l))||roster[0]
 let audio=null,frameId=0,disposed=false,keys=null,started=null
 const close=()=>box.close()
 function stop(keepAudio=false){
  cancelAnimationFrame(frameId)
  if(audio&&!keepAudio){audio.close().catch(()=>{});audio=null}
  if(keys)window.removeEventListener('keydown',keys)
  keys=null
  if(started!==null){
   api.cancelLesson?.(started)
   started=null
  }
  if(box.classList.contains('handStage'))api.stopDancer()
  box.classList.remove('handStage','hs-review')
 }
 function dispose(){
  disposed=true
  stop()
  box.classList.remove('hs','hs-studio')
  box.removeAttribute('aria-label')
 }
 function menu(message=''){
  stop()
  api.onMenu?.()
  box.classList.add('hs')
  box.classList.toggle('hs-studio',integrated)
  box.setAttribute('aria-label',title)
  const count=roster.filter(passed).length
  const stars=roster.filter(perfect).length
  const label=integrated?(count===4?'Move unlocked':count+' of 4 passed')+
   (stars===4?' · ★ Gold star':stars?' · '+stars+' silver ★':''):'Practice preview'
  box.innerHTML=`<div class="hs-head"><div><small>${label}</small><h2>${title}</h2></div>
   <button class="hs-exit" id="hsClose" aria-label="${integrated?'Return to studio':'Close studio'}">×</button></div>
   ${integrated?'':`<div class="hs-switch" role="group" aria-label="Choose levels">
    <button data-set="0">25–28<span>Top Rock</span></button>
    <button data-set="1">29–32<span>Tutting</span></button>
    <button data-set="2">33–36<span>Party Machine</span></button>
   </div>`}
   <p class="hs-info"></p>
   <div class="hs-list"></div>
   <div id="hsDetail" aria-live="polite"></div>
   <p class="hs-error" role="alert" hidden></p>
   <button id="hsStart" class="gold"></button>
   <div class="hs-foot">8 bars · 95 to pass · ${integrated?'10 stamina':'No stamina or XP'}</div>`
  get('hsClose').onclick=close
  const select=l=>{
   current=l
   box.querySelectorAll('.hs-choice').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.level)===l.level)))
   get('hsDetail').innerHTML=pattern(l.counts)+`<p>${l.tip}</p>`
   get('hsStart').disabled=!playable(l)
   get('hsStart').textContent='Start Level '+l.level
  }
  const groupButtons=box.querySelectorAll('.hs-switch button')
  const showSet=lesson=>{
   const group=Math.floor(lessons.indexOf(lesson)/4)
   groupButtons.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.set)===group)))
   box.querySelector('.hs-info').innerHTML=[
    'Use one thumb per lane. Tap together on <b>Both</b>. Rest when your lane is empty.',
    '<b>&amp;</b> is halfway between beats. Tap both hands when the letters line up.',
    'Count <b>1 &amp; 2 &amp; 3 &amp; 4 &amp;</b>. Tap both on 4. A dot means that hand rests.'
   ][group]
   const list=box.querySelector('.hs-list')
   const set=integrated?roster:lessons.slice(group*4,group*4+4)
   list.innerHTML=set.map(l=>{
    const locked=!playable(l)
    const best=bests.get(l.level)
    const badge=locked?'Locked':perfect(l)?'★ 100':passed(l)&&!(best>=pass)?'✓ Passed':best!=null?'Best '+best:Math.round(trackFor(l).bpm)+' BPM'
    return `<button data-level="${l.level}" class="hs-choice"${locked?' disabled':''}>
     <span class="hs-no">${l.level}</span><span class="hs-name">${l.title}<span class="hs-song"></span></span>
     <span class="hs-best"${perfect(l)?' data-star':''}>${badge}</span></button>`
   }).join('')
   list.querySelectorAll('.hs-choice').forEach((button,n)=>{
    const l=set[n]
    button.querySelector('.hs-song').textContent=button.disabled?
     'Score 95 on Level '+(l.level-1):trackFor(l).title
    button.onclick=()=>select(l)
   })
   select(lesson)
  }
  groupButtons.forEach((button,i)=>button.onclick=()=>{
   if(button.getAttribute('aria-pressed')!=='true')showSet(lessons[i*4])
  })
  showSet(current)
  if(message){
   if(integrated)box.querySelector('.hs-info').hidden=true
   const alert=box.querySelector('.hs-error')
   alert.textContent=message;alert.hidden=false
  }
  get('hsStart').onclick=play
  box.scrollTop=0
 }
 function interrupted(){
  stop()
  box.innerHTML=`<div class="hs-retry"><small>Level ${current.level}</small><h2>Let’s try that again</h2>
   <p class="hs-info" role="alert">The lesson was interrupted. No stamina spent.</p>
   <div class="hs-actions"><button id="hsLevels">Levels</button><button id="hsStart" class="gold">Retry Level ${current.level}</button></div></div>`
  get('hsLevels').onclick=()=>menu()
  get('hsStart').onclick=play
 }
 async function play(){
  if(disposed||!box.open)return
  if(!playable(current))return menu('Pass the preceding lesson to unlock this level.')
  stop()
  const lesson=current,track=trackFor(lesson),beat=60/track.bpm
  box.innerHTML=`<small>Level ${lesson.level}</small><h2>Getting ready…</h2><button id="hsCancel">Back to levels</button>`
  get('hsCancel').onclick=()=>menu()
  let ctx=null
  try{
   api.onLoad?.()
   ctx=audio=new AudioContext()
   const move=moveFor(lesson.level)
   const loadMove={'Top Rock':api.loadTopRock,Tutting:api.loadTutting,'Party Machine':api.loadPartyMachine}[move]
   const [music,words,clip]=await api.prepareLessonAudio(ctx,Promise.all([
    api.sound?api.readEdit(ctx,track):null,api.sound?api.loadCount(ctx):null,
    clips.get(move)??loadMove?.(),api.ensembleReady
   ]))
   if(disposed||!box.open||audio!==ctx)return
   if(clip)clips.set(move,clip)
   await run(ctx,lesson,track,beat,music,words,clip)
  }catch{
   if(disposed||!box.open||audio!==ctx)return
   interrupted()
  }
 }
 async function run(ctx,lesson,track,beat,music,words,clip){
  const lanes=makeLanes(lesson.counts),cues=barCues(lesson.counts)
  box.classList.add('stage','handStage')
  box.innerHTML=`<div class="hs-top">
    <div><small>Level ${lesson.level}${clip?' · '+moveFor(lesson.level):''}</small><b id="hsCue">Watch</b></div>
    <div class="hs-progress">${Array.from({length:bars},()=>'<i></i>').join('')}</div>
    <button class="hs-exit" id="hsQuit" aria-label="Leave lesson">×</button>
   </div>
   <div class="hs-rails${clip?.wrists?' hs-rock hs-wide-arms':clip?' hs-rock':''}">${lanes.map(({hand,times})=>`<div class="hs-rail" data-side="${hand}">
    <div class="hs-line"></div>
    ${times.map(t=>`<div class="hs-note" hidden><b>${beatLabel(t)}</b><span class="beat"></span></div>`).join('')}
    <div class="hs-call"></div>
   </div>`).join('')}</div>
   <div id="hsDemo"><small>Watch first</small><b id="hsPrompt"></b></div>
   <div id="hsCount" hidden></div>
   <div class="hs-pads">${hands.map((h,i)=>`<button data-side="${h}" aria-label="Tap ${names[h].toLowerCase()}">
    <span>${names[h]}</span><kbd>${i?'J':'F'}</kbd></button>`).join('')}</div>`
  get('hsQuit').onclick=()=>menu()
  const cue=get('hsCue'),demo=get('hsDemo'),prompt=get('hsPrompt'),count=get('hsCount')
  const progress=box.querySelectorAll('.hs-progress i')
  // Display a sample note per active lane while the pattern is demonstrated.
  const samples=[...box.querySelectorAll('.hs-rail')].map(rail=>{
   const el=document.createElement('div')
   el.className='hs-note hs-sample';el.style.top='85%';el.hidden=true
   el.innerHTML='<b></b><span class="beat"></span>'
   rail.append(el)
   return el
  })
  const stride=track.countStride??1,lead=4+4*stride
  // Finish binding and drawing the avatar before scheduling the demonstration.
  // First-frame GPU setup must not take time out of the spoken count-in.
  let base=null
  const clock=()=>base===null?-lead:(ctx.currentTime-base)/beat
  api.startDancer(clock,clip)
  // Give slower GPUs time to compile the studio scene. A long initial
  // frame resets the warm-up, but a slow device can still start the round.
  prompt.textContent='Ready'
  await api.lessonDeadline(new Promise(ready=>{
   let start=performance.now(),prev=start,frames=0
   const warm=now=>{
    if(now-prev>140)frames=0
    prev=now
    if(ctx!==audio||disposed||++frames>=14||now-start>=2200)ready()
    else requestAnimationFrame(warm)
   }
   requestAnimationFrame(warm)
  }),5000)
  if(ctx!==audio||!box.open||disposed)return
  // Begin only after assets and the first frame are ready. Closing during
  // load must not start a scored attempt or consume stamina.
  if(integrated){
   started=lesson.level-1
   const status=await api.startLesson(started)
   if(ctx!==audio||!box.open||disposed)return
   if(status===false||typeof status==='string'){
    started=null
    return menu(status||'This lesson isn’t available yet.')
   }
  }
  if(integrated&&api.sound)globalThis.GrooveVictory?.warm(ctx)
  base=ctx.currentTime+.25+lead*beat
  demo.dataset.ready='yes'
  if(music){
   const src=ctx.createBufferSource()
   src.buffer=music
   api.musicalIntro(ctx,src,words,base,beat,bars,true,stride)
   // Demonstrate the same subdivisions the player will hear. Leave the
   // count-in to musicalIntro, with the first scored beat exactly at base.
   for(let bar=-1;bar<bars;bar++)for(const {time} of cues){
    const when=base+(bar<0?time-lead:bar*4+time)*beat
    const o=ctx.createOscillator(),g=ctx.createGain()
    o.frequency.value=time%1?680:850
    g.gain.setValueAtTime((bar<0 ? .24 : .13)*(time%1 ? .78 : 1),when)
    g.gain.exponentialRampToValueAtTime(.001,when+.08)
    o.connect(g).connect(ctx.destination);o.start(when);o.stop(when+.09)
   }
  }
  let last=null
  const shown=[]
  function feedback(lane,hit){
   const [tone,,label]=hit?.extra?['very','','Extra tap']:timingCell(hit)
   lane.call.textContent=hit?.value===100?'Perfect':label
   lane.call.dataset.tone=tone
   if(!api.reduceMotion)lane.call.animate([{transform:'scale(1.08)'},{transform:'scale(1)'}],{duration:150})
  }
  function strike(lane,event){
   if(ctx!==audio||!box.open||!shown.length)return
   const frame=shown.findLast(f=>f.at<=event.timeStamp)??shown.at(-1)
   const hit=recordTap(lane,frame.u,judgeTap)
   if(!hit)return
   if(!hit.extra)lane.notes[hit.index].hidden=true
   feedback(lane,hit)
   if(!api.reduceMotion)lane.pad.animate([{transform:'scale(.94)'},{transform:'scale(1)'}],{duration:130})
  }
  lanes.forEach((lane,i)=>{
   const rail=box.querySelectorAll('.hs-rail')[i]
   lane.notes=rail.querySelectorAll('.hs-note:not(.hs-sample)')
   lane.call=rail.querySelector('.hs-call')
   lane.pad=box.querySelectorAll('.hs-pads button')[i]
   const down=e=>{
    if(e.button!==0)return
    e.preventDefault()
    strike(lane,e)
   }
   // Accept independent pointer IDs, including a second thumb on the same frame.
   lane.pad.onpointerdown=rail.onpointerdown=down
   lane.pad.oncontextmenu=rail.oncontextmenu=e=>e.preventDefault()
  })
  keys=e=>{
   if(!box.open||e.altKey||e.ctrlKey||e.metaKey)return
   const side=['KeyF','KeyJ'].indexOf(e.code)
   if(side<0)return
   e.preventDefault()
   if(!e.repeat)strike(lanes[side],e)
  }
  window.addEventListener('keydown',keys)
  const stalled=api.watchLessonClock(ctx)
  function step(){
   if(audio!==ctx||!box.open||disposed)return
   if(stalled())return interrupted()
   const u=clock()
   if(u>=bars*4){review(lesson,lanes,beat);return}
   shown.push({at:performance.now(),u})
   if(shown.length>32)shown.shift()
   const preview=u<-4*stride,counting=!preview&&u<0
   // Hold each demonstration cue until the next note, even across a rest.
   const index=preview?cues.findLastIndex(c=>c.time<=u+lead):counting?Math.floor(u/stride)+4:Math.floor(u)
   const key=preview?index:counting?index+cues.length:index+cues.length+4
   if(key!==last){
    last=key
    demo.hidden=!preview;count.hidden=!counting
    const mark=preview?cues[index]?.mark:null
    prompt.textContent=names[mark]||'Ready'
    count.textContent=counting?String(5+index):''
    cue.textContent=preview?'Watch the pattern':counting?'Get ready':'Bar '+(Math.floor(u/4)+1)+' / '+bars
    if(!preview&&!counting)progress[Math.floor(u/4)].classList.add('lit')
    lanes.forEach((lane,i)=>{
     const lit=plays(mark,lane.hand)
     lane.pad.classList.toggle('hs-lit',lit)
     samples[i].hidden=!lit
     if(lit)samples[i].firstChild.textContent=beatLabel(cues[index].time)
    })
   }
   for(const lane of lanes){
    while(lane.expired<lane.times.length&&u-lane.times[lane.expired]>.4000000005){
     if(lane.points[lane.expired]==null)feedback(lane,null)
     lane.expired++
    }
    lane.notes.forEach((note,j)=>{
     const delta=lane.times[j]-u
     const hide=lane.points[j]!=null||delta>3.7||delta<-.4000000005
     if(note.hidden!==hide)note.hidden=hide
     if(!hide)note.style.top=(85-26*delta)+'%'
    })
   }
   frameId=requestAnimationFrame(step)
  }
  step()
 }
 function review(lesson,lanes,beat){
  started=null
  // Use this same output for feedback instead of opening two audio contexts on Start.
  stop(integrated)
  const total=roundScore(lanes.flatMap(scoredPoints)),won=total.score>=pass
  bests.set(lesson.level,Math.max(bests.get(lesson.level)??0,total.score))
  const scores=lanes.map(l=>roundScore(scoredPoints(l)))
  const steps=division(lesson.counts)
  const next=won&&lesson.level<roster.at(-1).level
  const first=integrated&&won&&!passed(lesson)
  const unlocked=first&&roster.filter(passed).length===3
  const newStar=integrated&&total.score===100&&!perfect(lesson)
  const gold=newStar&&roster.filter(perfect).length===3
  const nextMove=integrated&&won&&!next?moveFor(lesson.level+1):null
  const rewards=[first?'+25 Groove Coins':'',newStar?(gold?'★ Gold star':'★ Silver star'):''].filter(Boolean)
  const onward=nextMove?nextMove+' Studio':integrated&&won&&!next?'All nine studios cleared!':''
  const action=next?'Try Level '+(lesson.level+1):!won?'Retry Level '+lesson.level:
   nextMove?'Take Me There':integrated?'Explore the City':'Finish'
  const secondary=nextMove?'Explore on My Own':'Levels'
  const weaker=scores[0].score===scores[1].score?null:scores[0].score<scores[1].score?lanes[0]:lanes[1]
  const extra=lanes.reduce((sum,l)=>sum+l.extras.size,0)
  const reviewData={pts:total.score,pass,won,extra,hand:weaker?names[weaker.hand]:null,
   hits:weaker?weaker.hits:lanes.flatMap(l=>l.hits),twoHands:true,next,
   travelTo:nextMove?api.studio+1:null,finished:integrated&&won&&!next&&!nextMove,
   practice:!integrated}
  box.classList.add('hs-review')
  box.innerHTML=`<div class="hs-head"><div><small>Level ${lesson.level} · ${lesson.title}</small>
   <h2>${total.score}<span>/100</span> · <strong id="hsVerdict">${won?'Passed!':'Try again'}</strong></h2></div>
   <button id="hsClose" class="hs-exit" aria-label="${integrated?'Return to studio':'Close studio'}">×</button></div>
   ${integrated?`<div class="hs-credit" role="status">
    ${unlocked?`<b class="hs-unlocked">✦ New move unlocked · ${moveFor(lesson.level)}</b>`:''}
    ${rewards.length?`<span class="${gold?'hs-gold':''}">${rewards.join(' · ')}</span>`:''}
    <div id="careerResult" hidden></div>
   </div>`:''}
   <div class="hs-sides">${lanes.map((lane,i)=>`<div data-side="${lane.hand}">${names[lane.hand]} <b>${scores[i].score}</b><small>${scores[i].perfect}/${lane.times.length} perfect</small></div>`).join('')}</div>
   <div class="hs-grid${steps===2?' hs-eighths':''}"><span>Bar</span>${[...lesson.counts].map((_,i)=>`<span>${steps===1?'Beat '+(i+1):i%2?'&amp;':i/2+1}</span>`).join('')}</div>
   <div class="hs-key">L / R · ✓ Perfect · ← Early · → Late · × Miss · ! Extra</div>
   <p id="hsTip" aria-live="polite"></p>
   <div class="hs-controls">
    ${onward?`<div class="hs-destination">${nextMove?'Next stop · ':''}${onward}</div>`:''}
    <div class="hs-actions"><button id="hsLevels">${secondary}</button><button id="hsAgain" class="gold">${action}</button></div>
   </div>`
  const grid=box.querySelector('.hs-grid')
  for(let t=0;t<bars*4;t+=1/steps){
   const bar=1+Math.floor(t/4),n=beatLabel(t)
   if(t%4===0){
    const label=document.createElement('span')
    label.textContent=bar
    grid.append(label)
   }
   const cell=document.createElement('button'),details=[]
   for(const lane of lanes){
    const j=lane.times.indexOf(t),hit=lane.hits[j]
    const [tone,mark,label]=lane.extras.has(t)?['very','!','Extra tap']:j<0?['rest','–','Rest']:timingCell(hit)
    const side=document.createElement('span')
    side.dataset.tone=tone;side.textContent=mark
    cell.append(side)
    const offset=hit?.delta?' ('+Math.round(Math.abs(hit.delta)*beat*1000)+' ms)':''
    details.push(names[lane.hand]+' '+label.toLowerCase()+offset)
   }
   const detail='Bar '+bar+', beat '+n+' · '+details.join(' · ')
   cell.setAttribute('aria-label',detail)
   cell.onclick=()=>{
    grid.querySelector('.selected')?.classList.remove('selected')
    cell.classList.add('selected')
    get('hsTip').textContent=detail
   }
   grid.append(cell)
  }
  get('hsClose').onclick=close
  get('hsLevels').onclick=()=>nextMove?api.leaveStudio(api.studio+1,false):menu()
  get('hsAgain').onclick=()=>{
   if(!won)return play()
   if(!next){
    if(integrated)return api.leaveStudio(nextMove?api.studio+1:null,!!nextMove)
    return menu()
   }
   current=roster[roster.indexOf(lesson)+1]
   if(integrated)play()
   else menu()
  }
  box.scrollTop=0
  const review=integrated
   ?api.finishLesson(lesson.level-1,total.score,{L:lanes[0].taps,R:lanes[1].taps},reviewData,audio)
   :api.lessonFeedback(reviewData.hits,reviewData)
  if(review){
   get('hsVerdict').textContent=review.headline
   get('hsTip').textContent=review.tip
  }
 }
 menu()
 return {dispose}
}
