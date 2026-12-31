// Results presentation only. The lesson, match and career services own all rewards.
;(() => {
 const buffers=new Map()
 let active=null, variation=-1
 function soundFile(ctx,key){
  if(!buffers.has(key)){
   buffers.set(key,fetch('/groove/guest/music/victory-'+key+'.mp3')
    .then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
    .then(data=>ctx.decodeAudioData(data))
    .catch(()=>{buffers.delete(key);return null}))
  }
  return buffers.get(key)
 }
 function warm(ctx){
  if(ctx&&ctx.state!=='closed')for(const file of ['roar','tally','coin','jackpot'])soundFile(ctx,file)
 }
 function soundTrack(ctx,quick,perfect,stamp){
  if(!ctx||ctx.state==='closed')return {play(){},stop(){}}
  const sources=[]
  let ended=false
  // Vary the pitch and pacing together. Never replay the last combination.
  variation=(variation+1+Math.floor(Math.random()*3))%4
  const pitch=[1,1.0595,.944,1.122][variation]
  const scale=quick ? .53 : 1
  function play(key,ms,volume,speed=1){
   if(ended)return
   soundFile(ctx,key).then(buffer=>{
    if(!buffer||ended||ctx.state==='closed')return
    const delay=(stamp+ms*scale-performance.now())/1000
    const offset=delay<-.38?-delay*speed:0
    if(offset>buffer.duration-.15)return
    const source=ctx.createBufferSource(),amp=ctx.createGain()
    const start=ctx.currentTime+Math.max(0,delay)
    source.buffer=buffer
    source.playbackRate.value=speed
    amp.gain.setValueAtTime(volume,start)
    if(key==='roar'){
     amp.gain.setValueAtTime(volume,start+.5*scale)
     amp.gain.exponentialRampToValueAtTime(volume*.24,start+1.38*scale)
    }
    source.connect(amp);amp.connect(ctx.destination)
    source.start(start,offset)
    sources.push({source,amp})
   }).catch(()=>{})
  }
  play('roar',0,perfect ? .8 : .58,1/pitch)
  play('tally',155,.74,quick?1.65:pitch*1.13)
  if(!quick)play('jackpot',2000,perfect ? .55 : .29,pitch)
  return {play,stop(){
   ended=true
   for(const {source,amp} of sources){
    try{
     amp.gain.cancelScheduledValues(ctx.currentTime)
     amp.gain.setTargetAtTime(0,ctx.currentTime,.013)
     source.stop(ctx.currentTime+.06)
    }catch{}
   }
  }}
 }
 const star='<path d="M12 1L15.3 8.2 23 9.2 17.4 14.6 18.8 22.4 12 18.6 5.2 22.4 6.6 14.6 1 9.2 8.7 8.2Z"/>'
 const crown='<path d="M1 5L7.4 10.3 12 2 16.6 10.3 23 5 20.4 17.5H3.6ZM4 19H20V22H4Z"/>'
 const icon=path=>'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">'+path+'</svg>'
 const money='<i class="gvCoin" aria-hidden="true">'+icon(star)+'</i>'
 const cap=(x)=>Math.min(1,Math.max(0,x))
 const ease=x=>1-(1-cap(x))**2
 const fmt=new Intl.NumberFormat('en-US').format
 const setText=(el,text)=>{if(el.textContent!==text)el.textContent=text}

 // A bounded canvas keeps the burst independent of WebGL and avoids hundreds
 // of animated elements on phones. All trajectories use elapsed time.
 function pyrotechnics(canvas,stage,badge,perfect,high,quick){
  const ctx=canvas.getContext('2d')
  if(!ctx)return ()=>{}
  const colors=['#ffdc53','#ff799d','#75ffe0','#fbf0ff','#b998ff','#ffa134']
  const count=quick?24:perfect?85:high?62:42
  const paper=Array.from({length:count},(_,i)=>({
   x:Math.random(),y:Math.random(),r:Math.random(),spin:i%2?1:-1,color:colors[i%6]
  }))
  let w=0,h=0,center,goal,lastReceipt=null
  function fit(){
   w=canvas.clientWidth;h=canvas.clientHeight
   const ratio=Math.min(devicePixelRatio||1,1.5,1600/Math.max(w,h,1))
   canvas.width=Math.floor(w*ratio);canvas.height=Math.floor(h*ratio)
   ctx.setTransform(ratio,0,0,ratio,0,0)
   const box=canvas.getBoundingClientRect(),spot=stage.getBoundingClientRect()
   center=[spot.left+spot.width/2-box.left,spot.top+spot.height*.52-box.top]
   const coin=badge.getBoundingClientRect()
   goal=[coin.left+coin.width/2-box.left,coin.top+coin.height/2-box.top]
  }
  fit()
  return (t,coins,leader,receipt)=>{
   if(canvas.clientWidth!==w||canvas.clientHeight!==h||lastReceipt!==receipt){
    fit()
    lastReceipt=receipt
   }
   ctx.clearRect(0,0,w,h)
   const [cx,cy]=center
   const reach=Math.min(w*.43,h*.46,235)
   for(const [i,p] of paper.entries()){
    const u=(t-p.r*320)/(2100+p.y*1100)
    if(u<=0||u>=1)continue
    const x=cx+p.spin*reach*(.35+p.x*.7)*(.52+.75*Math.sin(Math.min(1,u*1.6)*1.7))
    const y=cy+reach*(u*u*5.6-(2.4+p.r*3.9)*u)
    if(y<0||y>h)continue
    ctx.save();ctx.translate(x,y);ctx.rotate(i+u*14)
    ctx.globalAlpha=cap(4*(1-u))
    ctx.fillStyle=p.color
    ctx.fillRect(-3,-5,6*Math.cos(u*19+i),10)
    ctx.restore()
   }
   if(high||leader){
    const waves=perfect||leader?4:2
    for(let j=0;j<waves;j++){
     const u=(t-580-j*465)/840
     if(u<0||u>1)continue
     const x=cx+(j%2?-1:1)*Math.min(w*.32,reach*1.18),y=cy+reach*(j<2?-.42:.38)
     ctx.lineCap='round';ctx.lineWidth=2
     ctx.globalAlpha=1-u
     for(let n=0;n<20;n++){
      const angle=n*Math.PI/10+j
      const dx=Math.cos(angle)*reach*.54,dy=Math.sin(angle)*reach*.54
      ctx.strokeStyle=n%2||perfect?'#ffe57d':colors[(j+n)%6]
      ctx.beginPath();ctx.moveTo(x+dx*ease(u*.72),y+dy*ease(u*.72))
      ctx.lineTo(x+dx*ease(u),y+dy*ease(u));ctx.stroke()
     }
    }
    ctx.globalAlpha=1
   }
   if(!coins)return
   // Curves terminate at the actual reward icon, including after rotation.
   for(let i=0;i<11;i++){
    const u=(t-1110-56*i)/790
    if(u<0||u>1)continue
    const p=paper[i],a=Math.sin(Math.PI*u)
    ctx.save()
    ctx.translate(cx+(goal[0]-cx)*u+p.spin*reach*a*(.38+p.x*.63),
     cy+(goal[1]-cy)*u-reach*a*(.45+p.y*.62))
    ctx.rotate(i+u*4);ctx.scale((.35+.65*Math.abs(Math.cos(u*9)))*a,a)
    ctx.fillStyle='#cd650b';ctx.beginPath();ctx.arc(0,2,13,0,2*Math.PI);ctx.fill()
    ctx.fillStyle='#ffcb32';ctx.strokeStyle='#fff1a8';ctx.lineWidth=2
    ctx.beginPath();ctx.arc(0,0,12,0,2*Math.PI);ctx.fill();ctx.stroke()
    ctx.fillStyle='#ab5207';ctx.font='bold 16px system-ui';ctx.textAlign='center';ctx.fillText('★',0,6)
    ctx.restore()
   }
  }
 }

 function play(o){
  active?.cancel()
  const {box,avatar,pts,ctx,opponent,stars,run,betweenRounds:quick}=o
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const next=!!o.nextLevel&&!o.guided
  const perfect=pts===100||stars===4,high=pts>=90
  const duration=quick?1650:perfect||o.newMove?3940:3450
  const panel=document.createElement('dialog')
  panel.id='gdVictory'
  panel.dataset.tier=perfect?'perfect':high?'high':'pass'
  panel.setAttribute('aria-labelledby','gvTitle')
  panel.innerHTML='<div class="gvRays"></div><div class="gvBoard">'+
   '<div class="gvHero"><div class="gvEyebrow"><i></i><span></span><i></i></div>'+
   '<h2 id="gvTitle"></h2><div class="gvScene"><div class="gvHalo"></div><div class="gvDancer"></div>'+
   '<span class="gvChampion" hidden>'+icon(crown)+'No. 1 on the board</span></div></div>'+
   '<div class="gvContent"><div class="gvNumbers"><span class="gvScore" aria-hidden="true">0</span><span class="gvUnit">/100</span></div>'+
   '<div class="gvPrize"></div>'+
   '<div class="gvTally"><div class="gvMoney" hidden>'+money+'<div><b></b><span>Groove Coins</span><span class="gvBalance"></span></div></div>'+
   '<div class="gvXp" hidden><div><b></b><span></span></div><div class="gvMeter"><div></div></div></div></div>'+
   '<div class="gvFooter"><button id="victorySkip" type="button">Tap to skip <span aria-hidden="true">››</span></button>'+
   '<div class="gvReady" hidden><button id="victoryPlay" type="button"></button>'+
   '<div><button id="victoryReview" type="button">Review timing</button><button id="victoryLevels" type="button">Studio levels</button></div></div></div></div>'+
   '</div><canvas class="gvFx" aria-hidden="true"></canvas>'
  const q=sel=>panel.querySelector(sel)
  const dancer=q('.gvDancer'),skip=q('#victorySkip'),go=q('#victoryPlay')
  const score=q('.gvScore'),amount=q('.gvMoney b'),balance=q('.gvBalance'),xp=q('.gvXp b'),rank=q('.gvXp span'),fill=q('.gvMeter div')
  const prize=q('.gvPrize'),tally=q('.gvTally'),coinBox=q('.gvMoney'),xpBox=q('.gvXp')
  const title=stars===4?'Gold star!':perfect?'Perfect!':opponent?(quick?'Round won!':'Victory!'):high?'Crushed it!':'Level clear!'
  q('#gvTitle').textContent=title
  q('.gvEyebrow span').textContent=opponent?(quick?'Battle round':o.ghost?'Ghost battle':'Dance battle'):
   'Level '+(o.level+1)+(o.studioName?' · '+o.studioName:'')
  q('.gvNumbers').setAttribute('aria-label',pts+' out of 100')
  q('.gvNumbers').setAttribute('role','img')
  if(stars){
   prize.classList.add(stars===4?'gvGold':'gvSilver')
   prize.innerHTML=icon(star)
   prize.append(stars===4?'4 perfect lessons · Studio mastered':'Silver star earned · '+stars+'/4 for gold')
  }else if(o.newMove)prize.textContent='Move unlocked · '+o.newMove
  else if(opponent)prize.textContent='You '+pts+'  –  '+o.cpu+' '+opponent
  else prize.textContent=perfect?'Another flawless run':o.coins?'First clear':'Lesson passed'
  go.textContent='Play Level '+o.nextLevel+'  →'
  let finished=false,closed=false,voiced=false,leader=false,coinPlayed=false
  let rewards=null,coins=o.coins||0,frame,announce,timer
  // In a multiplayer round the mission can pay out before the other dancer finishes.
  // Count up from the same starting balance regardless of the response order.
  const receipt=o.receipt?.roundId===run?o.receipt:null
  const openingBalance=o.wallet-(o.coins||0)-(receipt?.added||0)
  const start=performance.now()
  const sound=soundTrack(ctx,quick,perfect,start)
  function voice(){
   if(!voiced&&!closed){voiced=true;o.voice?.()}
  }
  function update(data){
   if(closed||data?.roundId!==run)return
   rewards=data
   coins=(o.coins||0)+(data.added||0)
   xpBox.hidden=!(data.earned>0)
   showRewards()
   if(data.earned>0){
    rank.textContent=(data.up?'↑ ':'')+'Lv. '+data.level
    if(data.up)xpBox.classList.add('gvLevelUp')
   }
   draw(finished?duration:performance.now()-start)
  }
  function showRewards(){
   coinBox.hidden=!coins
   tally.hidden=!coins&&!rewards?.earned
  }
  function draw(t){
   const phase=finished||reduce?duration:quick?t*1.9:t
   const pointPhase=cap((phase-115)/1190)
   setText(score,String(Math.floor(pts*ease(pointPhase))))
   if(pointPhase===1&&!score.classList.contains('gvFinal'))score.classList.add('gvFinal')
   if(coins){
    const value=Math.round(coins*ease((phase-1260)/1150))
    setText(amount,'+'+fmt(value))
    setText(balance,o.unlimited?'Unlimited':fmt(openingBalance+value)+' total')
    if(!coinPlayed&&!finished){
     coinPlayed=true
     sound.play('coin',Math.max(1170,(performance.now()-start)*(quick?1.9:1)),.68,[1,1.05,.96,1.1][variation])
    }
   }
   if(rewards?.earned>0){
    const ratio=ease((phase-1620)/1100),earned=Math.round(rewards.earned*ratio)
    setText(xp,'+'+fmt(earned)+' XP')
    const total=rewards.total-rewards.earned+earned
    fill.style.transform='scaleX('+(total>=9900||rewards.up&&total===rewards.total&&total%100===0?1:(total%100)/100)+')'
   }
  }
  function tick(now){
   if(finished||closed)return
   const t=now-start
   draw(t)
   fireworks(quick?t*1.9:t,coins,leader,rewards)
   frame=requestAnimationFrame(tick)
  }
  function close(action){
   if(closed)return
   closed=true
   clearTimeout(announce);clearTimeout(timer);cancelAnimationFrame(frame)
   observer.disconnect()
   box.removeEventListener('close',cancel)
   sound.stop()
   if(active?.panel===panel)active=null
   if(panel.open)panel.close()
   panel.remove()
   if(box.open&&box.querySelector('#mini'))box.querySelector('#mini').append(avatar)
   if(!box.open||!action)return
   o.finish(action)
  }
  function cancel(){close()}
  function finish(skipped=false){
   if(closed||finished)return
   finished=true
   clearTimeout(timer);cancelAnimationFrame(frame)
   if(skipped)sound.stop()
   voice()
   if(!next){close('review');return}
   draw(duration)
   panel.classList.add('gvDone')
   skip.hidden=true
   q('.gvReady').hidden=false
   go.focus({preventScroll:true})
  }
  const anchor=box.querySelector(o.twoHands?'#hsAgain':'#go')
  const observer=new MutationObserver(()=>{if(!anchor?.isConnected||!box.open)cancel()})
  observer.observe(box,{childList:true})
  box.addEventListener('close',cancel)
  panel.addEventListener('cancel',event=>{
   event.preventDefault()
   if(finished)close('review')
   else finish(true)
  })
  panel.addEventListener('click',()=>{if(!finished)finish(true)})
  go.onclick=()=>close('play')
  q('#victoryReview').onclick=()=>close('review')
  q('#victoryLevels').onclick=()=>close('levels')
  document.body.append(panel)
  dancer.append(avatar)
  panel.showModal()
  skip.focus({preventScroll:true})
  active={run,panel,cancel,update}
  if(receipt)update(receipt)
  else {showRewards();draw(0)}
  const fireworks=reduce?null:pyrotechnics(q('.gvFx'),dancer,q('.gvCoin'),perfect,high,quick)
  if(!reduce)frame=requestAnimationFrame(tick)
  announce=setTimeout(voice,quick?785:1440)
  timer=setTimeout(()=>finish(),reduce?Math.min(1450,duration):duration)
  o.ranking?.then(rows=>{
   if(closed||!rows?.[0]?.firstPlace||rows[0].score!==pts||rows[0].level!==o.level+1)return
   leader=true
   q('.gvChampion').hidden=false
   panel.classList.add('gvLeader')
  }).catch(()=>{})
 }
 window.GrooveVictory={play,warm,cancel:()=>active?.cancel(),update:data=>active?.update(data)}
})()
