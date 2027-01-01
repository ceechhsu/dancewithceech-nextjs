// Offsets are seconds from the start of each shared program. No player or
// third-party asset is requested while browsing the street or the listings.
;(function(root){
 'use strict'
 const cycle=2250
 const shows=[
  [0,353,'IoMbeDhG9fU','Nicholas Brothers','Stormy Weather · With Cab Calloway'],
  [360,16,'Fm_BSZA6ghM','Sammy Davis Jr.','Early footwork · Short'],
  [380,351,'NqVhYKynIIo','The Lockers','Dance routine · 1975'],
  [740,73,'-w8_n0t9lLM','Electric Boogaloos','Solo performances'],
  [820,60,'GDoV9aDyNlU','Jeffrey Daniel','The moonwalk and the backslide'],
  [885,297,'CauNjt2j-BM','Michael Jackson','Billie Jean · Motown 25'],
  [1190,494,'vl96KAUBGDU','Jabbawockeez','Freestyle without masks'],
  [1690,439,'tDYJKTLgD8o','Playboys Inc.','4th Annual Original Boogaloo Reunion BBQ'],
  [2135,40,'N8HWGYxM4dI','The D Soraki','Red Bull Dance Your Style · Short'],
  [2180,60,'AMbHzabzSGc','MT Pop','Red Bull Dance Your Style · Short']
 ].map(([offset,length,id,title,detail],i)=>Object.freeze({offset,length,id,title,detail,i}))
 const pad=n=>String(n).padStart(2,'0')
 function time(ms,compact=false){
  const d=new Date(ms),h=d.getHours()
  return (h%12||12)+':'+pad(d.getMinutes())+(d.getSeconds()?':'+pad(d.getSeconds()):'')+(compact?'':h<12?' AM':' PM')
 }
 const duration=n=>Math.floor(n/60)+':'+pad(n%60)
 function schedule(ms){
  const second=Math.floor(ms/1000)
  const origin=Math.floor(second/cycle)*cycle
  const make=(n)=>{
   const clip=shows[n%shows.length]
   const start=(origin+clip.offset+(n>=shows.length?cycle:0))*1000
   return {...clip,start,end:start+clip.length*1000}
  }
  let index=shows.length-1
  while(index>0&&shows[index].offset>second-origin)index--
  const slot=make(index),current=ms<slot.end?slot:null
  const next=make(index+1)
  return {current,next,remaining:Math.ceil(((current?.end??next.start)-ms)/1000),
   program:()=>Array.from({length:shows.length},(_,i)=>make(index+(current?0:1)+i))}
 }
 // Optional event handling through YouTube's official API. The regular
 // embedded player and its own controls also work if the API is blocked.
 let api
 function iframeAPI(){
  if(window.YT?.Player)return Promise.resolve(window.YT)
  if(api)return api
  api=new Promise((resolve,reject)=>{
   const script=document.createElement('script')
   const prior=window.onYouTubeIframeAPIReady
   window.onYouTubeIframeAPIReady=()=>{resolve(window.YT);prior?.()}
   script.src='https://www.youtube.com/iframe_api'
   script.referrerPolicy='strict-origin-when-cross-origin'
   script.onerror=reject
   document.head.append(script)
  })
  return api
 }
 const play='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6 3l15 9-15 9Z"/></svg>'
 function create({now,marquee,hush,resume,canOpen,mute,visit}){
  const dialog=document.createElement('dialog')
  dialog.id='gdTheater'
  dialog.setAttribute('aria-labelledby','dtTitle')
  dialog.innerHTML='<div class="dtHouse"><div class="dtHeader"><div class="dtTitleBlock"><div class="dtBrand">Groove District</div><h2 id="dtTitle">Dance Theater</h2></div>'+
   '<button id="dtExit" aria-label="Close showtimes">×</button></div>'+
   '<section class="dtLobby"><div class="dtFeature"><div class="dtBeams"></div><span id="dtLabel"></span><h3 id="dtName"></h3>'+
   '<div id="dtFeatureDetail"></div><div id="dtProgress"><div></div></div><div id="dtRemaining"></div></div>'+
   '<div class="dtBill"><div class="dtListHead"><b>Showtimes</b><span>Your local time</span></div>'+
   '<ol id="dtShows" aria-label="Screening times"></ol></div>'+
   '<div class="dtTicket"><button id="dtEnter"></button><p id="dtHint"></p></div></section>'+
   '<section id="dtHouseScreen" hidden><div class="dtScreenSpace"><div id="dtFrame"></div><div id="dtSlate" hidden><span></span><b></b><small></small></div></div>'+
   '<div class="dtTransport"><div class="dtCredit"><strong id="dtNow"></strong><small id="dtNext"></small></div>'+
   '<button id="dtSync">Rejoin live</button><button id="dtBoard">Showtimes</button></div>'+
   '<div id="dtMessage" role="status"></div></section></div>'
  document.body.append(dialog)
  const q=s=>dialog.querySelector(s)
  const entry=q('#dtEnter'),exit=q('#dtExit'),list=q('#dtShows'),lobby=q('.dtLobby')
  const screen=q('#dtHouseScreen'),frame=q('#dtFrame'),slate=q('#dtSlate'),message=q('#dtMessage')
  const progress=q('#dtProgress div'),sync=q('#dtSync'),board=q('#dtBoard')
  let seated=false,remote=false,temporary=false,player=null,timer,lastShow,playing,marqueeKey
  const text=(el,s)=>{if(el.textContent!==s)el.textContent=s}
  function street(ms=now()){
   const {current,next}=schedule(ms)
   const key=current?.start??-next.start
   if(key===marqueeKey)return
   marqueeKey=key
   marquee({title:current?.title??'Intermission',time:current?time(current.start,true):'•',
    next:next.title,nextTime:time(next.start,true)})
  }
  function listing(state){
   const {current,next}=state
   const feature=current||next
   text(q('#dtLabel'),current?'Now playing':'Up next')
   text(q('#dtName'),feature.title)
   text(q('#dtFeatureDetail'),feature.detail)
   list.replaceChildren(...state.program().map(clip=>{
    const row=document.createElement('li')
    if(clip.start===current?.start)row.setAttribute('aria-current','true')
    row.innerHTML='<time></time><div><b></b><small></small></div><span></span>'
    row.querySelector('time').textContent=time(clip.start)
    row.querySelector('b').textContent=clip.title
    row.querySelector('small').textContent=clip.detail
    row.querySelector('span').textContent=duration(clip.length)
    return row
   }))
   text(q('#dtHint'),remote?'Free · Repeats every '+Math.floor(cycle/60)+' min '+cycle%60+' sec.':'Free · No stamina needed. YouTube loads when you sit.')
  }
  function stop(){
   playing=null
   try{player?.destroy()}catch{}
   player=null
   frame.replaceChildren()
   message.replaceChildren()
  }
  function poster(kicker,title,detail){
   frame.hidden=true;slate.hidden=false
   text(q('#dtSlate span'),kicker);text(q('#dtSlate b'),title);text(q('#dtSlate small'),detail)
  }
  function launch(clip,ms){
   stop()
   const elapsed=Math.min(clip.length-1,Math.max(0,Math.floor((ms-clip.start)/1000)))
   const id=clip.id
   const film=document.createElement('iframe')
   const params=new URLSearchParams({playsinline:'1',autoplay:'1',enablejsapi:'1',origin:location.origin,
    start:String(elapsed),rel:'0',mute:mute()?'1':'0'})
   film.title='YouTube · '+clip.title+' · '+clip.detail
   film.allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
   film.referrerPolicy='strict-origin-when-cross-origin'
   film.allowFullscreen=true
   film.src='https://www.youtube-nocookie.com/embed/'+id+'?'+params
   slate.hidden=true;frame.hidden=false
   playing=clip.start
   frame.append(film)
   function unavailable(){
    if(!film.isConnected)return
    const link=document.createElement('a')
    link.target='_blank';link.rel='noopener noreferrer'
    link.href='https://www.youtube.com/watch?v='+id
    link.textContent='Open on YouTube ↗'
    message.replaceChildren('Unavailable here. ',link)
   }
   film.addEventListener('error',unavailable,{once:true})
   iframeAPI().then(YT=>{
    if(!film.isConnected)return
    player=new YT.Player(film,{events:{
     onReady:e=>{if(film.isConnected&&mute())e.target.mute()},
     onError:unavailable,
     onAutoplayBlocked:()=>{if(film.isConnected)text(message,'Tap play on the screen to join.')},
     onStateChange:e=>{if(film.isConnected&&e.data===1)text(message,'')}
    }})
   }).catch(()=>{}) // Native controls remain available.
  }
  function tick(force=false){
   const ms=now()
   street(ms)
   if(!dialog.open)return
   const state=schedule(ms),{current,next,remaining}=state
   const key=current?.start??-next.start
   if(seated){
    if(temporary||document.hidden)return
    if(!current){
     if(playing!==null)stop()
     poster('Intermission',next.title,'Starts in '+remaining+'s')
    }else if(force||playing!==key)launch(current,ms)
    text(q('#dtNow'),current?.title||'Intermission')
    text(q('#dtNext'),'Next · '+time(next.start)+' · '+next.title)
    sync.disabled=!current
   }else{
    if(key!==lastShow||force)listing(state)
    text(q('#dtRemaining'),current?duration(remaining)+' left   ·   Repeats at '+time(current.start+cycle*1000):'Intermission · Starts in '+remaining+'s')
    progress.style.transform='scaleX('+(current?(ms-current.start)/(current.end-current.start):0)+')'
   }
   lastShow=key
  }
  function setView(watch){
   stop()
   seated=watch;temporary=false;sync.textContent='Rejoin live'
   screen.hidden=!watch;lobby.hidden=watch
   dialog.classList.toggle('dtWatching',watch)
   exit.setAttribute('aria-label',watch?'Leave theater':'Close showtimes')
   entry.innerHTML=remote?'Walk to theater':play+'Take a seat'
   tick(true)
   if(watch)exit.focus({preventScroll:true})
   else entry.focus({preventScroll:true})
  }
  function open(fromMap=false){
   if(dialog.open||!canOpen())return
   remote=fromMap
   hush()
   dialog.showModal()
   setView(false)
   list.scrollTop=0
   timer=setInterval(()=>tick(),300)
  }
  function close(){
   if(!dialog.open)return
   clearInterval(timer)
   stop()
   temporary=seated=false
   dialog.close()
   resume()
  }
  entry.onclick=()=>{if(remote){close();visit()}else setView(true)}
  board.onclick=()=>setView(false)
  sync.onclick=()=>{temporary=false;sync.textContent='Rejoin live';tick(true)}
  exit.onclick=close
  dialog.oncancel=e=>{e.preventDefault();close()}
  function suspend(){
   if(dialog.open&&seated){
    stop();temporary=true;sync.disabled=false;sync.textContent='Resume'
    poster('Screening paused','Welcome back','Tap Resume to rejoin the current show.')
   }
  }
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)suspend()
   else tick()
  })
  window.addEventListener('pagehide',suspend)
  return {open,close,street,get active(){return dialog.open},get seated(){return seated}}
 }
 root.DanceTheater={create,schedule,cycle,time}
})(typeof window==='object'?window:globalThis)
