const test=require('node:test'),assert=require('node:assert/strict')
const vm=require('node:vm'),fs=require('node:fs')
const app={}
for(const file of ['spotlight','spotlight-audio'])vm.runInNewContext(fs.readFileSync('district/'+file+'.js','utf8'),app)
const {scheduled,upcoming}=app.SunsetStage,{spatial}=app.SunsetSound
const tracks=['studio','toprock','tutting','partymachine'].flatMap(name=>require('../district/'+name+'-cuts.json'))
const hour=Date.UTC(2026,11,30,21),roster=[{name:'One'},{name:'Two'},{name:'Three'}]
const card=level=>({current:{hour,level,roster},next:{hour:hour+3600000,level:(level+4)%36,roster}})
test('all 36 lesson cues and BPMs stay on the same beat through both encores and a late arrival',()=>{
 assert.equal(tracks.length,36)
 for(const track of tracks){
  const data=card(track.level-1)
  for(let i=0;i<3;i++){
   const start=hour+i*300000
   const intro=scheduled(data,tracks,start)
   assert.equal(intro.active,true);assert.equal(intro.slot,i)
   assert.equal(intro.phase,'intro')
   assert.equal(intro.roster,roster)
   assert.ok(intro.lead>0)
   assert.equal(intro.track.slug,track.slug)
   const one=scheduled(data,tracks,start+intro.one*1000)
   assert.equal(one.phase,'dance');assert.equal(one.beat,0)
   const late=scheduled(data,tracks,start+intro.one*1000+6*60000/track.bpm)
   assert.ok(Math.abs(late.beat-6)<.001)
   const end=start+intro.one*1000+track.bars*240000/track.bpm
   assert.equal(scheduled(data,tracks,end+30).phase,'outro')
   assert.equal(scheduled(data,tracks,end+23810).active,false)
  }
 }
})
test('no carryover into next hour, no invented dancers, next showing follows the actual show clock',()=>{
 const d=card(5)
 assert.equal(upcoming(d,hour+499).slot,1)
 assert.equal(upcoming(d,hour+301000).slot,2)
 assert.equal(upcoming(d,hour+600000).card,d.next)
 assert.equal(scheduled(d,tracks,hour+3600000),null)
 assert.equal(scheduled(d,tracks,hour-10),null)
 d.current.roster=[]
 assert.equal(scheduled(d,tracks,hour+5000).active,false)
})
test('sound fades with distance and walls, flips with the camera, and stays centered in the audience',()=>{
 const path=[70,55,50,40,30,20,10,5].map(d=>spatial(15.5,73-d,0).level)
 assert.equal(path[0],0);assert.equal(path[1],0);assert.equal(path.at(-1),1)
 assert.ok(path.slice(2).every((x,i)=>x>path[i+1]))
 assert.equal(spatial(15.5,73,0).pan,0)
 const left=spatial(30,77,0)
 assert.ok(left.pan<0)
 assert.ok(spatial(30,77,Math.PI).pan>0)
 assert.ok(spatial(30,77,0,true).level<left.level*.5)
})
test('all MC lines and crowd sound are packaged as playable audio files',()=>{
 for(const f of ['heads-up','welcome','intro','encore','lights','hands','outro','challenge','cheer']){
  assert.ok(fs.statSync('district/music/hype-'+f+'.mp3').size>15000)
 }
})
const {countdown,timeline}=app.SunsetStage,{announcement,nextCall}=app.SunsetSound
test('all 3 shows have five, three and one minute cues with no competing encore reminder',()=>{
 const d=card(8)
 for(let slot=0;slot<3;slot++){
  const show={card:d.next,start:d.next.hour+slot*300000,slot}
  assert.equal(countdown(show,show.start-300001),null)
  assert.equal(countdown(show,show.start),null)
  for(let i=0;i<5;i++){
   const c=countdown(show,show.start-(5-i)*60000+400)
   assert.equal(c.minutes,5-i)
   assert.equal(c.elapsed,.4)
   assert.equal(c.slug,'sunset-warmup-'+[1,2,1,2,3][i])
   assert.equal(c.cue,[slot?null:'five',null,'heads-up',null,'one'][i])
  }
 }
 const demo={card:d.current,start:hour,slot:0}
 assert.deepEqual([21000,14000,7000].map(t=>countdown(demo,hour-t,true).minutes),[5,3,1])
 d.current.roster=[]
 assert.equal(countdown(demo,hour-60000),null)
})
test('count down populated positions only, then hand off to music, next show, studio and venue',()=>{
 for(const n of [1,2,3]){
  const bill={...card(0).current,roster:roster.slice(0,n)}
  const at=ms=>timeline(bill,tracks[0],hour+ms,hour,0)
  assert.equal(at(3899).introducing,-1)
  for(let i=0;i<n;i++){
   const start=3900+5600*i
   assert.equal(at(start).introducing,n-1-i)
   assert.equal(at(start+5500).introducing,n-1-i)
   assert.equal(at(start+2000).introTime,2)
  }
  const t=at(0)
  assert.equal(at(t.lead*1000).introducing,-1)
  assert.equal(at(t.one*1000).beat,0)
  const end=t.one*1000+t.beats*60000/t.bpm
  assert.equal(at(end+3000).closing,'')
  assert.equal(at(end+4000).closing,'next')
  assert.equal(at(end+11200).closing,'train')
  assert.equal(at(end+17400).closing,'mention')
  const promo=at(end+17400).promotion
  assert.ok(['hall','style'].includes(promo))
  assert.notEqual(timeline(bill,tracks[0],hour+end+17400,hour,1).promotion,promo)
  assert.equal(at(end+23805).active,false)
 }
})
test('spoken names, placements and integer scores are composed only from packaged sounds',()=>{
 const plan=(name,score=100,i=0)=>JSON.parse(JSON.stringify(announcement({name,score},i)))
 assert.deepEqual(plan('Funk Master'),{place:'first',words:['funk'],spoken:'',score:['perfect']})
 assert.deepEqual(plan('Guest0203',74,1),{place:'second',words:['guest','n0','n2','n0','n3'],spoken:'',score:['n70','n4','points']})
 assert.deepEqual(plan('GrooveStar 27',99,2),{place:'third',words:['word-groove','word-star','n2','n7'],spoken:'',score:['n99','points']})
 assert.equal(plan('DancerOne').spoken,'Dancer One')
 assert.equal(plan('../unknown').spoken,'')
 assert.equal(plan('../unknown').words.length,0)
 const files=new Set(['next','train','five','again','one','hall','style','oh-five','at','am','pm'])
 for(let score=0;score<=100;score++){
  const a=plan('Guest'+String(1500+score),score,score%3)
  assert.ok(a.score.length)
  for(const k of [a.place,...a.words,...a.score])files.add(k)
 }
 for(const n of ['Guest9102','Guest9017','Guest7132','Guest9632','Funk Master','Zara','Imani','Dante'])files.add(plan(n).words[0])
 for(const a of ['Groove','Funky','Disco','Rhythm','Neon','Soul','Velvet','Sonic']){
  for(const b of ['Star','Wave','Fox','Beat','Spin','Pop','Flash','Jam']){
   const auto=plan(a+b+' 805')
   assert.equal(auto.words.length,5)
   auto.words.forEach(s=>files.add(s))
  }
 }
 for(let i=0;i<9;i++)files.add('move-'+i)
 for(const token of files)assert.ok(fs.statSync('district/music/hype-'+token+'.mp3').size>1500,token)
})
test('each outro speaks the next move and listener-local time, including noon and midnight',()=>{
 const words=(level,h,m)=>[...nextCall({card:{level},start:new Date(2026,11,30,h,m).getTime()})]
 assert.deepEqual(words(5,20,5),['next','move-1','at','n8','oh-five','pm'])
 assert.deepEqual(words(35,12,0),['next','move-8','at','n12','pm'])
 assert.deepEqual(words(20,0,10),['next','move-5','at','n12','n10','am'])
 assert.deepEqual(words(18,3,45),['next','move-4','at','n3','n40','n5','am'])
})

test('five-minute set, two encores and all closings share one MC channel on the real show clock',async()=>{
 let ms=0
 const played=[]
 const noop=()=>{}
 const node=()=>{
  const param={value:1,setTargetAtTime:noop,cancelScheduledValues:noop,setValueAtTime:noop}
  return {gain:param,frequency:param,playbackRate:{value:1},connect:dest=>dest,disconnect:noop,stop:noop,
    start(){played.push(this.buffer.slug)}}
 }
 const ctx={state:'running',get currentTime(){return ms/1000},createBufferSource:node,createGain:node,createBiquadFilter:node,
  decodeAudioData:slug=>({slug,duration:slug.startsWith('hype-') ? .45 : 60})}
 const env={clearTimeout,window:{addEventListener:noop},document:{addEventListener:noop},AbortSignal,performance:{now:()=>ms},
  fetch:async path=>({ok:true,arrayBuffer:()=>path.split('/').at(-1).replace('.mp3','')})}
 vm.runInNewContext(fs.readFileSync('district/spotlight-audio.js','utf8'),env)
 const sound=env.window.SunsetSound.mixStage({context:()=>ctx,folder:'/',street:{volume:.15}})
 const lineup=[{name:'Funk Master',score:100},{name:'Guest7132',score:99},{name:'Guest9102',score:89}]
 const a={hour:hour-3600000,level:0,roster:lineup},b={hour,level:4,roster:lineup},c={hour:hour+3600000,level:8,roster:lineup}
 for(ms=-300000;ms<=685000;ms+=250){
  // The hour rolls over while the fresh snapshot takes 2.5 seconds.
  const t=hour+ms,data=ms<2500?{current:a,next:b}:{current:b,next:c}
  const active=scheduled(data,tracks,t)
  const opening=app.SunsetStage.pendingOpening(data,t)
  if(active)active.nextShow=upcoming(data,t)
  const warm=!active||active.active?null:countdown(active.nextShow,t)
  sound.update({ms:t,show:active,opening,playing:active?.active,warm,sound:true,music:true,x:15.5,z:77,yaw:0,nearStage:true})
  await new Promise(resolve=>setImmediate(resolve))
 }
 const count=name=>played.filter(k=>k==='hype-'+name).length
 assert.equal(count('five'),1)
 assert.equal(count('again'),2)
 for(const token of ['heads-up','one','third','second','first','perfect','n99','n80','n9','guest7132','guest9102','funk','outro','next','train'])assert.equal(count(token),3,token)
 assert.equal(count('move-1'),2)
 assert.equal(count('move-2'),1)
 assert.equal(count('style')+count('hall'),3)
 assert.equal(count('encore'),1)
 assert.ok(played.includes('sunset-warmup-2'))
 assert.equal(played.filter(k=>k==='sunset-warmup-3').length,3)
 assert.deepEqual(played.slice(played.indexOf('hype-third'),played.indexOf('hype-third')+5),['hype-third','hype-guest9102','hype-n80','hype-n9','hype-points'])
 for(let i=1;i<=3;i++)assert.ok(fs.statSync('district/music/sunset-warmup-'+i+'.mp3').size>200000)
})
