// Sunset Stage shares the footstep AudioContext and the studio's existing edits.
// Audio is scheduled against the same show clock as the dancers, even on late entry.
;(function(root){
'use strict'
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(n,b))
function spatial(x,z,yaw,inside=false){
 const dx=15.5-x,dz=73-z,d=Math.hypot(dx,dz),a=clamp((55-d)/49)
 const proximity=a*a*(3-2*a)
 return {d,level:proximity*(inside?.38:1),pan:clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(7,d),-1,1)*.86}
}
// Only known audio tokens can become file paths. Custom nicknames never
// leave the device for speech, even when the browser offers cloud voices.
const pronunciations=new Map([
 ['funkmaster','funk'],['zara','zara'],['dante','dante'],['imani','imani'],
 ...['guest9102','guest7132','guest9632','guest9017'].map(id=>[id,id])
])
function announcement(row,index){
 const name=String(row.name||'').trim(),key=name.toLowerCase().replaceAll(' ','')
 const guest=/^guest(\d{4})$/.exec(key)
 const auto=/^(groove|funky|disco|rhythm|neon|soul|velvet|sonic)(star|wave|fox|beat|spin|pop|flash|jam)(\d{2,3})$/.exec(key)
 const digits=s=>Array.from(s,d=>'n'+d)
 const words=pronunciations.has(key)?[pronunciations.get(key)]
  :guest?['guest',...digits(guest[1])]
  :auto?['word-'+auto[1],'word-'+auto[2],...digits(auto[3])]:[]
 const n=row.score
 const score=n===100?['perfect']:!Number.isInteger(n)||n<0||n>100?[]:
  [...(n<20||n%10===0||n>=95?['n'+n]:['n'+(n-n%10),'n'+n%10]),...(n===1?[]:['points'])]
 const spoken=!words.length&&/^[a-z][a-z\d ]{2,19}$/i.test(name)?name.replace(/([a-z])([A-Z])/g,'$1 $2'):''
 return {place:['first','second','third'][index],words,spoken,score}
}
function nextCall(next){
 const time=new Date(next.start),hour=time.getHours(),minute=time.getMinutes()
 const minutes=minute===0?[]:minute===5?['oh-five']:
  minute<10?['n0','n'+minute]:minute<20||minute%10===0?['n'+minute]:['n'+(minute-minute%10),'n'+minute%10]
 return ['next','move-'+Math.floor(next.card.level/4),'at','n'+(hour%12||12),...minutes,hour<12?'am':'pm']
}
function localVoice(){
 try{
  const voices=root.speechSynthesis?.getVoices().filter(v=>v.localService&&/^en\b/i.test(v.lang))
  return voices?.find(v=>/daniel|alex|david|aaron|fred|guy|reed/i.test(v.name))||voices?.[0]
 }catch{return null}
}
function mixStage({context,folder,street}){
 const cache=new Map(),refs=new Map()
 let graph,clock,voiceUntil=0,lastCue='',lastWelcome=-Infinity,near=false,lastAnnounce='',lastIdle='',hidden=false
 let duck=1,ambient=null,asked=null,lastMention=-Infinity,preloaded=null,nextKey=null,lastMix=null
 function build(ctx){
  const master=ctx.createGain(),tone=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?.()
  tone.type='lowpass'
  master.gain.value=0
  master.connect(tone)
  if(pan)tone.connect(pan).connect(ctx.destination)
  else tone.connect(ctx.destination)
  const buses={}
  for(const name of ['voice','music','crowd']){
   const g=ctx.createGain()
   g.connect(master);buses[name]=g
  }
  return {ctx,master,tone,pan,buses}
 }
 function ramp(param,value,t=.09){
  if(Math.abs(param.value-value)<.0001)return
  param.setTargetAtTime(value,graph.ctx.currentTime,t)
 }
 function get(slug){
  if(!cache.has(slug)){
   const request=fetch(folder+'music/'+slug+'.mp3',{signal:AbortSignal.timeout(14000)})
    .then(r=>{if(!r.ok)throw Error();return r.arrayBuffer()})
    .then(b=>graph.ctx.decodeAudioData(b)).catch(()=>{cache.delete(slug);return null})
   cache.set(slug,request)
   // Keep only two one-minute DJ cues plus the featured lesson cut.
   if(!slug.startsWith('hype-')){
    const dj=slug.startsWith('sunset-warmup-')
    const music=[...cache.keys()].filter(k=>!k.startsWith('hype-')&&k.startsWith('sunset-warmup-')===dj)
    for(const key of music.slice(0,dj?-2:-1))cache.delete(key)
   }
  }
  return cache.get(slug)
 }
 function stop(bus){
  const prev=refs.get(bus)
  refs.delete(bus)
  try{prev?.src?.stop()}catch{}
  if(bus==='voice'){
   voiceUntil=0
   if(prev?.clips){
    for(const src of prev.clips)try{src.stop()}catch{}
    clearTimeout(prev.timer);clearTimeout(prev.end)
    if(prev.local)try{root.speechSynthesis.cancel()}catch{}
   }
  }
 }
 function cancel(){
  for(const k of refs.keys())stop(k)
  if(graph){graph.master.gain.cancelScheduledValues(graph.ctx.currentTime);graph.master.gain.setValueAtTime(0,graph.ctx.currentTime)}
  lastCue='';asked=null;duck=1;street.volume=.15
 }
 function play(bus,slug,cue,elapsed=0,delay=0,limit=Infinity){
  if(!graph||!slug||hidden)return
  const prior=refs.get(bus)
  if(prior?.cue===cue&&(!prior.retryAt||prior.retryAt>performance.now()))return
  stop(bus)
  const ref={cue},start=performance.now()/1000+delay-elapsed
  refs.set(bus,ref)
  get(slug).then(buffer=>{
   if(hidden||refs.get(bus)!==ref||!graph)return
   if(!buffer||graph.ctx.state!=='running'){ref.retryAt=performance.now()+1800;return}
   const lag=performance.now()/1000-start
   // Seek the music to the shared beat. Never cut the first word off a voice line.
   const at=bus==='voice'?0:lag
   if(at>=buffer.duration-.02||bus==='voice'&&lag>1.6)return
   const src=graph.ctx.createBufferSource()
   ref.src=src;src.buffer=buffer;src.connect(graph.buses[bus])
   if(bus==='voice'&&limit<Infinity){
    const remaining=limit-lag-.05
    if(remaining<=0||buffer.duration>remaining*1.15)return
    src.playbackRate.value=Math.max(1,buffer.duration/remaining)
   }
   src.start(graph.ctx.currentTime+Math.max(0,-at),Math.max(0,at))
   if(bus==='voice')voiceUntil=performance.now()+buffer.duration/src.playbackRate.value*1000
   src.onended=()=>{src.disconnect();ref.src=null}
  }).catch(()=>{ref.retryAt=performance.now()+1800})
 }
 function line(id,key,limit=Infinity){
  if(lastCue===key)return
  lastCue=key
  play('voice','hype-'+id,key,0,0,limit)
 }
 function rollCall(show){
  const index=show.introducing,key='roll'+show.key+':'+index
  if(lastCue===key)return
  lastCue=key
  stop('voice')
  const closing=show.closing==='next'
  const {place,words,spoken,score}=closing?{place:'next',words:nextCall(show.nextShow).slice(1),score:[]}:announcement(show.roster[index],index)
  const budget=closing?show.nextLength:show.turnLength
  const ref={key,clips:[]},start=performance.now()/1000-(closing?show.closeTime:show.introTime)
  refs.set('voice',ref)
  Promise.all([place,...words,...score].map(s=>get('hype-'+s))).then(buffers=>{
   if(hidden||refs.get('voice')!==ref||graph.ctx.state!=='running')return
   const after=performance.now()/1000-start
   // If someone arrives mid-introduction, start on the next whole phrase.
   // Don't read out part of a guest number or an incomplete score.
   const voice=spoken&&localVoice()
   const say=voice&&root.SpeechSynthesisUtterance
   const parts=[buffers.slice(0,1),buffers.slice(1,1+words.length),buffers.slice(1+words.length)]
   const groups=parts.map((group,i)=>{
    if(i===1&&say)return [{text:spoken,duration:Math.min(2.1,1+spoken.length*.064)}]
    return group.every(Boolean)?group:[]
   })
   const available=budget-after-.08
   const length=()=>groups.reduce((n,g)=>n+(g.length ? .085 : 0)+g.reduce((s,b)=>s+b.duration,0),0)
   const maxRate=after>1.05?1.14:1.32
   if(length()>available*maxRate)groups[0]=[]
   if(length()>available*maxRate)groups[1]=[]
   const duration=length()
   if(available<.1||!duration||duration>available*1.32)return
   const rate=Math.max(1,duration/available)
   const ctx=graph.ctx
   let t=ctx.currentTime
   for(const group of groups){
    if(!group.length)continue
    for(const clip of group){
     const sec=clip.duration/rate
     if(clip.text){
      const at=t,delay=Math.max(0,at-ctx.currentTime)*1000
      ref.timer=setTimeout(()=>{
       if(hidden||refs.get('voice')!==ref||ctx.state!=='running'||ctx.currentTime>at+.17)return
       try{
        const synth=root.speechSynthesis
        if(synth.speaking||synth.pending)return
        const u=new root.SpeechSynthesisUtterance(clip.text)
        u.voice=voice;u.lang=voice.lang;u.rate=Math.min(1.55,1.16*rate)
        u.volume=clamp(.82*graph.master.gain.value)
        ref.local=u
        u.onend=u.onerror=()=>{ref.local=null}
        synth.speak(u)
        ref.end=setTimeout(()=>{if(ref.local===u)synth.cancel()},sec*1000)
       }catch{ /* The visible name remains available on devices without local speech. */ }
      },delay)
     }else{
      const src=ctx.createBufferSource()
      ref.clips.push(src);src.buffer=clip;src.playbackRate.value=rate
      src.connect(graph.buses.voice);src.onended=()=>src.disconnect()
      src.start(t)
     }
     t+=sec
    }
    t+=.085/rate
   }
   voiceUntil=performance.now()+(t-ctx.currentTime)*1000
  })
 }
 function refresh(){
  if(!clock)return
  const {ms,show,nearStage,playing,inside,music,sound,previewing,x,z,yaw,warm,quiet}=clock
  const ctx=context()
  const p=spatial(x,z,yaw,inside)
  const muted=!ctx||ctx.state!=='running'||hidden||!sound||quiet||p.level<.001
  if(muted){
   if(refs.size||duck!==1)cancel()
   if(!nearStage)near=false
   return
  }
  if(!graph)graph=build(ctx)
  const {buses,master,tone,pan}=graph
  const talking=performance.now()<voiceUntil
  const id=show?.key
  if(pan)ramp(pan.pan,p.pan)
  ramp(tone.frequency,inside?930:Math.max(2800,18500-p.d*246))
  ramp(master.gain,p.level)
  ramp(buses.voice.gain,.91)
  ramp(buses.crowd.gain,talking?.17:.42)
  ramp(buses.music.gain,music?(talking?.13:.39):0,.065)
  const dt=Math.min(.1,Math.max(0,(performance.now()-(ambient??0))/1000))
  ambient=performance.now()
  const audible=music&&refs.get('music')?.src&&(warm||playing&&show.elapsed>=show.lead-.45)
  const goal=1-clamp(p.level*(audible?1.06:talking?.8:0))
  duck+=(goal-duck)*(1-Math.exp(-dt*6))
  street.volume=clamp(.15*duck)
  if(clock.opening){
   stop('music')
   const {elapsed,key}=clock.opening
   if(elapsed<1)line('again','intro'+key,3.9-elapsed)
   near=true
  }else if(playing){
   const {track,elapsed,phase,roster,slot,nextShow}=show
   if(nextShow&&nextKey!==nextShow.start){
    nextKey=nextShow.start
    for(const token of [...nextCall(nextShow),'train'])get('hype-'+token)
   }
   if(track&&music)play('music',track.slug,'song'+id,elapsed,show.lead)
   else stop('music')
   asked=null
   if(show.introducing>=0)rollCall(show)
   if(phase==='intro'&&elapsed<1){
    const speech=slot<2?'again':slot===2?'encore':roster.length<3||previewing?'lights':'intro'
    line(speech,'intro'+id,3.9-elapsed)
   }
   if(phase==='dance'&&show.beat>=show.beats/2&&show.beat<show.beats/2+1.6&&show.beats>=24)line('hands','hands'+id)
   if(show.closing==='next'&&nextShow)rollCall(show)
   else if(show.closing==='train'&&show.trainTime<.8)line('train','train'+id,6.4-show.trainTime)
   else if(show.promotion&&show.promoTime<.9){
    line(show.promotion,'mention'+id,6.6-show.promoTime)
    lastMention=ms
   }else if(phase==='outro'&&!show.closing&&show.closeTime< -2.35){
    line('outro','outro'+id,-show.closeTime)
    play('crowd','hype-cheer','cheer'+id)
   }
   near=true
  }else{
   if(warm&&music){
    play('music',warm.slug,'warm'+warm.key,warm.elapsed)
    if(warm.upcoming&&warm.elapsed>53&&warm.key!==lastMix){
     lastMix=warm.key;get('sunset-warmup-'+warm.upcoming)
    }
   }else stop('music')
   if(warm?.cue&&warm.elapsed<3&&lastAnnounce!==warm.key){
    lastAnnounce=warm.key
    line(warm.cue,'soon'+warm.key)
    lastMention=ms;near=true
   }else if(asked&&performance.now()<=asked.until&&!inside&&(!warm||ms-lastMention>6000)){
    line(asked.topic,'answer'+asked.until)
    asked=null;lastWelcome=lastMention=ms;near=true
   }else if(nearStage&&!inside&&!warm){
    if(!near&&ms-lastWelcome>90000&&!talking){
     line('welcome','hi'+ms);lastWelcome=ms
    }else if(ms-Math.max(lastWelcome,lastMention)>45000&&ms%120000<1200&&!talking&&lastIdle!==Math.floor(ms/120000)){
     lastIdle=Math.floor(ms/120000);line(['challenge','hall','style'][lastIdle%3],'idle'+lastIdle)
    }
    near=true
   }else if(p.d>17)near=false
  }
 }
 function hide(){hidden=true;cancel()}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)hide();else hidden=false})
 window.addEventListener('pagehide',hide)
 window.addEventListener('pageshow',()=>{hidden=false})
 return {
  update(data){clock=data;refresh();return performance.now()<voiceUntil},
  hush:cancel,
  mention(topic){
   if((topic==='hall'||topic==='style')&&clock?.sound&&!clock.quiet&&!clock.playing&&clock.nearStage){
    asked={topic,until:performance.now()+1800}
   }
  },
  warmup(music,occasion){
   if(preloaded===occasion||hidden)return
   const ctx=context()
   if(!ctx||ctx.state!=='running')return
   preloaded=occasion
   if(!graph)graph=build(ctx)
   for(const key of ['five','heads-up','one'])get('hype-'+key)
   if(music)get('sunset-warmup-1')
  },
  prepare(track,roster=[]){
   const ctx=context()
   if(!ctx||ctx.state!=='running'||hidden)return
   if(!graph)graph=build(ctx)
   if(track)get(track.slug)
   for(const key of ['lights','intro','again','encore','outro','cheer','hands','hall','style','train','five','heads-up','one'])get('hype-'+key)
   // Warm only the files needed by this lineup, once near the venue.
   roster.forEach((row,i)=>{
    const {place,words,spoken,score}=announcement(row,i)
    if(spoken)localVoice()
    for(const key of [place,...words,...score])get('hype-'+key)
   })
  },
  react(){if(clock?.sound&&!clock.quiet)play('crowd','hype-cheer','reaction'+performance.now())}
 }
}
root.SunsetSound={spatial,mixStage,announcement,nextCall}
})(typeof window!=='undefined'?window:globalThis)
