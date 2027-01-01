// Server snapshots decide who plays. The browser only projects the shared score clock.
;(function(root){
'use strict'
const HOUR=3600000,SET=300000
// The concert camera and the stage audio share the same front row seat.
// Backdrop occlusion must follow that seat even if the player is backstage.
const audienceView={x:15.5,z:77,yaw:0}
const clock=(t,day=false)=>new Date(t).toLocaleTimeString([],{
 ...(day?{weekday:'short'}:{}),hour:'numeric',minute:'2-digit'
})
// Fixed podium slots keep every audience member on the same downbeat,
// even when a name is long or voice files load slowly.
const OPEN=3900,TURN=5600,THANKS=3200,NEXT=7600,TRAIN=6400,MENTION=6600
function timeline(card,track,ms,start,slot){
 if(!card||!track)return null
 const bpm=track.bpm,beats=track.bars*4,age=ms-start,count=card.roster.length
 const lead=OPEN+count*TURN,one=lead+Math.round((track.countStride||1)*240000/bpm)
 const beat=(age-one)*bpm/60000,post=age-one-beats*60000/bpm
 const left=(THANKS+NEXT+TRAIN+MENTION-post)/1000,active=age>=0&&left>0&&count>0
 const turn=Math.floor((age-OPEN)/TURN)
 const introducing=active&&age>=OPEN&&age<lead?count-1-turn:-1
 const introTime=introducing<0?0:(age-OPEN-turn*TURN)/1000
 const promoIndex=slot>=3?slot-3:slot+Math.floor(card.hour/HOUR)
 const closeTime=(post-THANKS)/1000
 const closing=!active||closeTime<0?'':post<THANKS+NEXT?'next':post<THANKS+NEXT+TRAIN?'train':'mention'
 const promotion=closing==='mention'?(promoIndex%2?'style':'hall'):null
 return {...card,key:start+'-'+slot,track,bpm,beats,elapsed:age/1000,beat,left,active,slot,
  lead:lead/1000,one:one/1000,introducing,introTime,turnLength:TURN/1000,
  closing,closeTime,nextLength:NEXT/1000,trainTime:closeTime-NEXT/1000,
  promotion,promoTime:closeTime-(NEXT+TRAIN)/1000,
  phase:!active?'idle':beat<0?'intro':beat<beats?'dance':'outro'}
}
function scheduled(data,tracks,ms){
 if(!data||ms<data.current.hour||ms>=data.current.hour+HOUR)return null
 const card=data.current,slot=Math.min(2,Math.floor((ms-card.hour)/SET))
 return timeline(card,tracks[card.level],ms,card.hour+slot*SET,slot)
}
// The first line is generic. A slow hour-boundary fetch must not suppress
// it, but only the newly frozen snapshot may introduce a dancer.
function pendingOpening(data,ms){
 const start=data?.next.hour
 if(!data?.next.roster.length||ms<start||ms>=start+OPEN)return null
 return {key:start+'-0',elapsed:(ms-start)/1000}
}
function upcoming(data,ms){
 if(!data)return null
 for(const card of [data.current,data.next]){
  for(let i=0;i<3;i++){
   const start=card.hour+SET*i
   if(start>ms)return {card,start,slot:i}
  }
 }
 return null
}
// A five-minute lead exactly coincides with the preceding performance for
// encores. Its opening line carries that reminder, never a second voice.
const WARMUP=[1,2,1,2,3],DEMO_STEP=7000
function countdown(next,ms,quick=false){
 if(!next?.card.roster.length||ms>=next.start)return null
 const shift=quick?DEMO_STEP*3:SET
 const age=ms-next.start+shift
 if(age<0)return null
 const i=quick?Math.floor(age/DEMO_STEP)*2:Math.floor(age/60000)
 const elapsed=(age%(quick?DEMO_STEP:60000))/1000
 const cue=i===0&&!next.slot?'five':i===2?'heads-up':i===4?'one':null
 return {key:next.start+'-'+i,cue,elapsed,minutes:5-i,remaining:next.start-ms,
  slug:'sunset-warmup-'+(quick?i/2+1:WARMUP[i]),upcoming:quick?null:WARMUP[i+1]}
}
function shortTime(delta){
 const s=Math.max(0,Math.ceil(delta/1000))
 return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
const name=(studioNames,level)=>studioNames[Math.floor(level/4)]
const awards=[[1,'Spotlight badge'],[10,'Silver mic pin'],[25,'Gold mic pin'],[50,'All-Star jacket'],[100,'Legendary stage outfit']]
function create(options){
 const {tracks,studioNames,rosterSamples,scene,stageAudio,request,navigate,lesson,wear,preview,anchor,labels,guest,identity,unlock}=options
 const title=card=>name(studioNames,card.level)
 const el=(tag,cls='',text='')=>{
  const e=document.createElement(tag)
  if(cls)e.className=cls
  if(text)e.textContent=text
  return e
 }
 const btn=(cls,label,fn)=>{
  const e=el('button',cls,label)
  e.type='button';e.onclick=fn;if(cls==='ssRow')e.setAttribute('aria-label',label);return e
 }
 const tag=btn('','MC Hype',()=>open())
 tag.id='stageHype';tag.style.setProperty('--c','#ffcd76');tag.hidden=true;labels.append(tag)
 const dialog=el('dialog','ssDialog')
 dialog.setAttribute('aria-labelledby','ssTitle')
 const hud=el('aside','ssDock'),toast=el('aside','ssInvite')
 hud.setAttribute('aria-label','Sunset Stage');toast.setAttribute('aria-live','polite')
 const screen=el('section','ssWatch')
 screen.setAttribute('aria-label','Spotlight performance')
 for(const panel of [hud,toast,screen])panel.hidden=true
 document.body.append(dialog,hud,toast,screen)
 let data,epoch=0,loaded=0,inflight,retry=0,show=null,rehearsal=null,watch=false,ctime=0,failed=false,focused='home',wearing=false
 let lastHud='',seenNotice='',hideAt=0,lastReaction=0,lastPrep='',lastSound='',view=null,stamp='',rehearsalBoard=null
 const preference='groove.spotlight.v1.'+identity
 const now=()=>epoch+performance.now()
 const claim=()=>data?.mine.shows||0
 const when=(hour)=>clock(hour,new Date(hour).toDateString()!==new Date(now()).toDateString())
 function sync(){
  if(inflight)return inflight
  const start=performance.now()
  inflight=Promise.resolve().then(request).then(d=>{
   if(!d?.mine||!Number.isFinite(d.now)||!Array.isArray(d.leaders))throw Error()
   for(const card of [d.current,d.next]){
    if(!card||!Number.isInteger(card.level)||!tracks[card.level]||!Number.isFinite(card.hour)||!Array.isArray(card.roster)||card.roster.length>3)throw Error()
   }
   if(d.current.hour+HOUR!==d.next.hour)throw Error()
   const old=claim()
   epoch=d.now-(performance.now()+start)/2
   loaded=performance.now();data=d;failed=false
   let nextWear=false
   try{nextWear=!!claim()&&localStorage.getItem(preference)==='yes'}catch{}
   if(nextWear!==wearing||nextWear&&claim()!==old){wearing=nextWear;wear(wearing?claim():0)}
   if(dialog.open)render(focused,true)
  }).catch(()=>{failed=true;retry=performance.now()+15000;if(dialog.open&&!data)render()}).finally(()=>inflight=null)
  return inflight
 }
 function stopWatch(){
  if(rehearsal)stageAudio.hush()
  watch=false;rehearsal=null;screen.hidden=true
  document.body.classList.remove('ssWatching')
 }
 function watchStage(){
  unlock();options.stop()
  watch=true
  screen.hidden=false;tag.hidden=true;toast.hidden=true;hud.hidden=true
  document.body.classList.add('ssWatching')
  stamp=''
 }
 function exit(){dialog.close();toast.hidden=true}
 function soundcheck(kind){
  if(!preview||!data)return
  unlock()
  exit()
  const card=kind!=='replay'?rehearsalBoard||{...data.current,roster:rosterSamples}:data.current
  if(!card.roster.length)return
  if(kind==='countdown')stageAudio.warmup(view?.music,'preview')
  stageAudio.prepare(tracks[card.level],card.roster)
  const begin=()=>{
   rehearsal={card,start:now()+(kind==='countdown'?DEMO_STEP*3:0),kind,slot:0}
   watchStage()
  }
  if(!view||view.indoor||view.distance>12)navigate(false,begin)
  else begin()
 }
 function travel(){
  exit();navigate(false,()=>{if(show?.active)watchStage()})
 }
 function react(k){
  if(performance.now()-lastReaction<810)return
  lastReaction=performance.now()
  scene.cheer(k)
  if(k==='clap')stageAudio.react()
 }
 function reactions(panel){
  for(const [k,icon,word] of [['clap','👏','Applaud'],['fire','🔥','Fire'],['heart','💜','Love']]){
   const b=btn('ssReact',icon,()=>react(k))
   b.setAttribute('aria-label',word);panel.append(b)
  }
 }
 const panelTitle=el('b'),panelStatus=el('small')
 const ask=btn('ssTalk','',()=>open())
 ask.append(panelStatus,panelTitle)
 const see=btn('ssPrimary','Watch',()=>watchStage())
 hud.append(ask,see)
 const head=el('div','ssBanner'),sub=el('small'),nameplate=el('b'),close=btn('ssExit','Exit view',stopWatch)
 const audience=el('div','ssReactions')
 const train=btn('ssTrain','Train',()=>{
  if(!data?.next)return
  // Encores keep their original lineup. Train for the next open board.
  const level=data.next.level
  stopWatch();lesson(level)
 })
 train.hidden=true
 const record=el('div','ssRecord'),song=el('b'),artist=el('small'),needle=el('i')
 record.setAttribute('role','status')
 record.setAttribute('aria-atomic','true')
 record.append(artist,song,needle)
 head.append(sub,nameplate)
 reactions(audience);audience.append(train)
 screen.append(head,close,record,audience)
 document.addEventListener('keydown',e=>{if(watch&&e.key==='Escape')stopWatch()})
 function list(card){
  const rows=el('ol','ssRanks')
  for(let i=0;i<3;i++){
   const person=card.roster[i]
   const li=el('li',person?'':'ssEmpty'),who=el('span','',person?.name||'Open spot')
   if(person?.me)who.append(el('em','','You'))
   li.append(el('i','',String(i+1)),who,el('b','',person?String(person.score):'—'))
   rows.append(li)
  }
  return rows
 }
 function target(card){
  const b=btn('ssPrimary','Take me to Level '+(card.level+1),()=>{exit();lesson(card.level)})
  return b
 }
 function render(page='home',retain=false){
  const scroll=retain?dialog.scrollTop:0
  focused=page
  const bar=el('div','ssBar')
  const cap=el('span','ssKicker','SUNSET STAGE')
  if(page!=='home')bar.append(btn('ssText','‹ Back',()=>render()))
  bar.append(cap,btn('ssClose','×',exit));bar.lastChild.setAttribute('aria-label','Close')
  const body=el('div','ssBody')
  dialog.replaceChildren(bar,body)
  const heading=el('h2','','MC Hype')
  heading.id='ssTitle'
  body.append(heading)
  const words=(s)=>body.append(el('p','',s))
  const link=(label,action)=>body.append(btn('ssRow',label,action))
  if(!data){
   words(failed?'I couldn’t load the lineup. Check your connection and try again.':'Checking the lineup…')
   if(failed)link('Try again',()=>{failed=false;render();sync()})
   if(!view||view.distance>12)body.append(btn('ssPrimary','Take Me There',travel))
   return
  }
  const ms=now(),next=upcoming(data,ms)
  const current=show?.active&&!rehearsal?data.current:next?.card?.roster.length?next.card:data.next
  const fresh=current===data.next, featured=data.next
  if(page==='home'){
   heading.textContent='Sunset Stage Spotlight'
   const chip=el('div','ssBill')
   const onAir=show?.active&&!rehearsal
   chip.append(el('small','',onAir?'ON STAGE NOW':(!current.roster.length?'OPEN LINEUP':fresh?'UP NEXT':'ENCORE')+'  •  '+when(fresh?current.hour:next.start)),
     el('b','',title(current)),el('span','','Level '+(current.level+1)+'  ·  '+tracks[current.level].title))
   body.append(chip,list(current))
   if(fresh)body.append(el('small','ssNote','Projected lineup · Locks on the hour'))
   const actions=el('div','ssActions')
   if(view?.distance>12||view?.indoor)actions.append(btn('ssPrimary','Take Me There',travel))
   else if(onAir)actions.append(btn('ssPrimary','Watch live',()=>{exit();watchStage()}))
   if(preview){
    actions.append(btn('ssPrimary','Soundcheck · 3 dancers',()=>soundcheck('demo')))
    actions.append(btn('ssText','Preview countdown + show',()=>soundcheck('countdown')))
    if(data.current.roster.length)actions.append(btn('ssText','Replay this hour’s lineup',()=>soundcheck('replay')))
   }
   if(actions.childNodes.length)body.append(actions)
   if(preview){
    const card=rehearsalBoard||data.current
    body.append(el('small','ssNote','Soundcheck · '+title(card)+' · Level '+(card.level+1)+(rehearsalBoard?' Top 3':' with stand-ins')+'. The countdown preview takes 21 seconds. No appearance credit.'))
   }
   const q=el('h3','','Ask MC Hype')
   body.append(q)
   for(const [key,label] of [['schedule','When’s the next show?'],['mine','Am I performing?'],['qualify','How do I get on stage?'],['awards','What can I earn?'],['leaders','Who’s performed the most?']])link(label,()=>render(key))
   for(const [key,label] of [['hall','What’s in the Dance Hall of Fame?'],['style','Where can I get dance clothes?']]){
    link(label,()=>{unlock();render(key);stageAudio.mention(key)})
   }
  }else if(page==='hall'||page==='style'){
   const go=(label,destination)=>link(label,()=>{exit();options.destination(destination)})
   if(page==='hall'){
    heading.textContent='Dance Hall of Fame'
    words('Meet the crews who helped shape street dance. Look for The Lockers, the Electric Boogaloos and Rock Steady Crew on the walls.')
    go('Take me to the Hall of Fame','hall')
   }else{
    heading.textContent='Dress for the stage'
    words('Want a new look? Try on dance clothes on Market Street. Sign in to buy with Groove Coins.')
    go('Above the Belt · Tops','tops')
    go('Below the Belt · Bottoms','bottoms')
    go('Fancy Footwork · Shoes','shoes')
    go('Off The Top · Hats','hats')
   }
  }else if(page==='schedule'){
   heading.textContent='Showtimes'
   words('One move every hour. Catch the same dancers again five and ten minutes later. Times are local to you.')
   for(const card of [data.current,data.next]){
    body.append(el('h3','',title(card)+' · Level '+(card.level+1)))
    body.append(el('p','ssTimes',[0,1,2].map(i=>when(card.hour+i*SET)).join('   ·   ')),list(card))
   }
   words('The next lineup can change until showtime.')
  }else if(page==='mine'){
   heading.textContent='Your stage time'
   const {nextHour,nextLevel}=data.mine
   const me=data.current.roster.findIndex(v=>v.me)
   if(me!==-1)words('You made it! You’re #'+(me+1)+' in this hour’s '+title(data.current)+' lineup.')
   words(nextHour?'You’re in line for '+name(studioNames,nextLevel)+', Level '+(nextLevel+1)+' at '+when(nextHour)+'. Check back on the hour to see who made the cut.':'You’re not in the next 36 lineups yet. Finish in the top three on any level to get on the bill.')
   words('Stage appearances • '+claim())
   link('How close am I?',()=>render('qualify'))
  }else if(page==='qualify'){
   heading.textContent='Get on stage'
   words('Finish in the top three on a level’s Top Ten board. The latest tied score wins. The lineup locks on the hour for all three shows. We rotate all nine studios, then move to the next lesson in each.')
   body.append(el('h3','',title(featured)+' · Level '+(featured.level+1)))
   words(featured.best==null?'You don’t have a Top Ten score on this level yet.':'Your best on the board is '+featured.best+'.')
   words(featured.cutoff==null?'There’s still a spot open.':featured.roster.some(p=>p.me)?'You’re on the list right now! Hold your spot until '+when(featured.hour)+'.':'Score '+featured.cutoff+' or higher to join the lineup before '+when(featured.hour)+'.')
   words('Your dancer can perform while you’re offline. New scores can light up the stage with your tap timing.')
   body.append(target(featured))
  }else if(page==='awards'){
   heading.textContent='Spotlight rewards'
   words('You’ve earned '+claim()+' appearance'+(claim()===1?'':'s')+'. Each featured hour counts once, including both encores.')
   for(const [amount,prize] of awards){
    const row=el('div','ssAward')
    row.append(el('i','',claim()>=amount?'★':String(amount)),el('span','',prize))
    body.append(row)
   }
   if(guest)words('Guest honors stay with this guest identity. Sign in before competing for lasting rewards.')
   if(claim()>0)body.append(btn('ssPrimary',wearing?'Take off stage rewards':'Wear my stage rewards',()=>{
    wearing=!wearing
    try{localStorage.setItem(preference,wearing?'yes':'no')}catch{}
    wear(wearing?claim():0)
    render('awards',true)
   }))
  }else if(page==='leaders'){
   heading.textContent='Most appearances'
   if(!data.leaders.length)words('The first lineup is coming soon.')
   data.leaders.forEach((p,i)=>{
    const row=el('div','ssAward')
    row.append(el('i','',String(i+1)),el('span','',p.name),el('b','',String(p.shows)))
    body.append(row)
   })
  }
  dialog.scrollTop=scroll
 }
 function open(){
  if(view?.sleep||watch||dialog.open)return
  if(preview&&!rehearsalBoard)options.readBoard().then(rows=>{
   if(Array.isArray(rows)&&rows.length>=3){
    rehearsalBoard={level:0,roster:rows.slice(0,3)}
    if(dialog.open&&focused==='home')render('home',true)
   }
  }).catch(()=>{})
  options.stop()
  render();dialog.showModal()
  if(performance.now()-loaded>15000||!data||failed)sync()
 }
 function notice(ms,show,headsUp){
  if(!data||!view||view.indoor||view.quiet||dialog.open||watch||!view.clear||rehearsal)return toast.hidden=true
  if(ms>hideAt)toast.hidden=true
  const card=headsUp?data.next:show?.active?data.current:null
  if(!card?.roster.length)return
  const me=card.roster.some(p=>p.me)
  const key=String(card.hour)+(headsUp?'soon':'now')
  if(key===seenNotice||!headsUp&&(show.slot||show.elapsed>12)||!toast.hidden)return
  seenNotice=key;hideAt=ms+11500
  const label=(me?'You’re on the bill! ':'')+title(card)+(headsUp?' in '+Math.ceil((card.hour-ms)/60000)+' min':' on stage now')
  toast.replaceChildren(btn('ssNotice',label+'  ·  Take Me There',travel),btn('ssClose','×',()=>{toast.hidden=true}))
  toast.lastChild.setAttribute('aria-label','Dismiss show notice')
  toast.hidden=false
 }


 function update(state){
  view=state
  const {pos,cam,indoor,clear,quiet}=state
  const t=performance.now(),ms=now()
  const checkBill=data&&data.next.hour-ms
  const warmupRefresh=checkBill>SET&&checkBill<SET+9000&&t-loaded>8000
  if(!state.sleep&&t>retry&&(!data||t-loaded>90000||ms>=data.current.hour+HOUR||warmupRefresh))sync()
  const live=scheduled(data,tracks,ms),soon=upcoming(data,ms)
  if(rehearsal&&(state.indoor||quiet||!watch))stopWatch()
  show=rehearsal?timeline(rehearsal.card,tracks[rehearsal.card.level],ms,rehearsal.start,rehearsal.kind==='replay'?4:3):live
  const checking=!!rehearsal&&ms<rehearsal.start
  if(watch&&((!show?.active&&!checking)||quiet||indoor||!clear))stopWatch()
  if(show)show.nextShow=soon
  const playing=!!show?.active
  if(dialog.open&&focused==='home'&&show&&lastSound!==show.key+playing){
   lastSound=show.key+playing
   render('home',true)
  }
  const nearStage=state.distance<10&&!indoor
  const warm=playing||!live&&!checking?null:countdown(checking?rehearsal:soon,ms,checking)
  if(data&&!state.sleep&&state.distance<45&&state.sound){
   const card=playing?show:soon?.card.roster.length&&soon.start-ms<18000?soon.card:null
   if(card&&lastPrep!==card.roster&&options.hasAudio()){
    lastPrep=card.roster;stageAudio.prepare(tracks[card.level],card.roster)
   }
   if(!playing&&!warm&&soon?.card.roster.length&&soon.start-ms<SET+9000&&options.hasAudio()){
    stageAudio.warmup(state.music,soon.start)
   }
  }
  const listener=watch?audienceView:{}
  const opening=!show&&!rehearsal?pendingOpening(data,ms):null
  const speaking=stageAudio.update({...state,...listener,show,opening,playing,ms,nearStage,inside:indoor,warm,previewing:!!rehearsal})
  if(!indoor&&!state.sleep){
   const f=show||{active:false,phase:'idle',beat:0,bpm:100,level:0,roster:[]}
   scene.frame({...f,time:state.time,speaking,pos:watch?audienceView:pos,cam})
  }
  if(watch){
   const key=show.key+show.phase+show.introducing+show.closing+(warm?.key||'')
   if(stamp!==key){
    stamp=key;nameplate.textContent=title(show)
    const dancer=show.roster[show.introducing]
    const cue=!!(dancer||show.closing||warm)
    train.hidden=!(show.closing&&data?.next)
    if(!train.hidden)train.textContent='Train · Level '+(data.next.level+1)
    head.classList.toggle('ssReplace',cue)
    record.classList.toggle('ssCall',cue)
    if(warm){
     artist.textContent='Countdown preview'
     song.textContent=warm.minutes+(warm.minutes===1?' minute':' minutes')+' to showtime'
    }else if(dancer){
     const place=['First','Second','Third'][show.introducing]
     artist.textContent=place+' place · '+dancer.score+(dancer.score===1?' point':' points')
     song.textContent=dancer.name
    }else if(show.closing==='next'&&soon){
     artist.textContent=(soon.card.roster.length?'Up next':'Open lineup')+' · '+when(soon.start)
     song.textContent=title(soon.card)
    }else if(show.closing==='train'&&data?.next){
     artist.textContent=title(data.next)+' · Level '+(data.next.level+1)
     song.textContent='Make the Top 3 for the next hour'
    }else if(show.promotion){
     artist.textContent=show.promotion==='hall'?'Meet the crews':'Dance clothes · Market Street'
     song.textContent=show.promotion==='hall'?'Dance Hall of Fame':'Above the Belt & Below the Belt'
    }else{
     artist.textContent=show.track.artist||'Sunset Stage'
     song.textContent=show.track.title
    }
    needle.style.transition='none'
    needle.style.transform='scaleX('+Math.min(1,Math.max(0,show.elapsed/(show.elapsed+show.left)))+')'
    requestAnimationFrame(()=>{
     needle.style.transition='transform '+Math.max(0,show.left)+'s linear'
     needle.style.transform='scaleX(1)'
    })
    sub.textContent=(rehearsal?rehearsal.kind==='replay'?'Replay':'Soundcheck':show.slot?'Encore':'Live')+'  /  Level '+(show.level+1)
   }
  }
  const canSee=clear&&!indoor&&!quiet&&!watch&&!dialog.open
  hud.hidden=!canSee||!nearStage
  if(!hud.hidden&&t>ctime){
   ctime=t+350
   const msg=playing?'Live · '+title(show):soon?.card.roster.length?title(soon.card)+' · '+(warm?shortTime(warm.remaining):when(soon.start)):'Sunset Stage'
   if(lastHud!==msg){lastHud=msg;panelTitle.textContent=msg}
   panelStatus.textContent=warm?'Ask MC Hype · Up next':'Ask MC Hype'
   see.hidden=!playing
  }
  tag.hidden=true
  if(canSee&&state.distance<17&&!state.nearMC){
   const pt=anchor.copy(scene.mc);pt.y=3.1;pt.project(cam)
   if(Math.abs(pt.x)<.98&&Math.abs(pt.y)<.9&&Math.abs(pt.z)<1){
    tag.style.left=(1+pt.x)*innerWidth/2+'px';tag.style.top=(1-pt.y)*innerHeight/2+'px'
    tag.hidden=false
   }
  }
  notice(ms,show,data&&ms>=data.next.hour-180000&&ms<data.next.hour-20000?data.next.hour:0)
  if(!hud.hidden||!canSee)toast.hidden=true
 }
 function wake(){
  if(!document.hidden&&options.available())sync()
 }
 document.addEventListener('visibilitychange',wake)
 window.addEventListener('pageshow',wake)
 sync()
 return {open,update,refresh:sync,stopWatch,
  districtTime:()=>data?now():Date.now(),
  get watching(){return watch},get viewpoint(){return watch?audienceView:null},get active(){return show?.active},get mc(){return scene.mc},
  hit:ray=>!watch&&scene.hitMC(ray),bodies:()=>scene.bodies(),hush:()=>stageAudio.hush(),
  get honors(){return wearing?claim():0},
  get soundcheck(){return !!rehearsal}}
}
root.SunsetStage={create,scheduled,upcoming,timeline,countdown,pendingOpening}
})(typeof window!=='undefined'?window:globalThis)
