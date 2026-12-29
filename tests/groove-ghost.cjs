const test=require('node:test')
const assert=require('node:assert/strict')
const source=require('node:fs').readFileSync(__dirname+'/../district/city.js','utf8')
const tracks=require('../district/studio-cuts.json')
const section=(from,to)=>source.slice(source.indexOf(from),source.indexOf(to,source.indexOf(from)))
const setup=section('function tempoLabel(','async function readEdit(')+section('const battleRanges=','function compose(')+section('function judgeTap(','function reviewRows(')
const lesson=section('async function lesson(','let sound=true,ac,run=0')

// Drive the same game clock and grade taps without a browser or player account.
function game(stamina=true,available=true){
 const log={begun:[],finished:[],energy:[],activity:[],coins:[]}
 const node=()=>({
  children:[],style:{},classList:{remove(){},add(){}},dataset:{},open:true,
  append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},
  setAttribute(){},animate(){},querySelector(){return this.heading??=node()},
  set innerHTML(html){if(html.includes('id=meter'))$('meter').children=Array.from(html.matchAll(/<i>/g),node)}
 })
 const els={},$=id=>els[id]??=node()
 const env={
  instrumentals:tracks,rivalTracks:tracks,log,$,careerData:{ghosts:[{...demo,house:true,id:"practice-nova"}]},document:{createElement:node},
  box:$('box'),streetAudio:{pause(){}},quiet(){},readyToDance:cost=>stamina&&cost===15,
  AudioContext:class{currentTime=0;resume(){} createBufferSource(){return {}}},
  activity:{count:key=>log.activity.push(key)},requestAnimationFrame:f=>{log.step=f},
  matchMedia:()=>({matches:true}),sound:false,reduceMotion:true,moves:['Two-Step'],studio:0,
  cast:Array.from({length:7},()=>({base:{}})),npcs:[{base:{}},{base:{}}],you:{base:{}},
  battleMoves:[],activeDance:()=>0,state:{},chooseMoves:()=>[0,1],moveName:String,
  stagePlayer(){},resetMove(){},danceOrder:[0,1,6],endStage(){},pink:'pink',mint:'mint',gold:'gold',
  beginCareer:data=>{log.begun.push(data);return {ticket:Promise.resolve(available?{ticket:'test'}:null)}},finishCareer:(...args)=>log.finished.push(args),
  popup:(...args)=>{log.popup=args},reward:n=>log.coins.push(n),changeEnergy:n=>log.energy.push(n),
  showReview:(times,hits,beat,opts)=>{log.result=opts},startGhost:g=>{log.replay=g},
  readEdit:async(_,track)=>{log.track=track;return {}},victoryMove:()=>null
 }
 const engine=Function(...Object.keys(env),setup+`
 let run=0,ac=null,battle=0,danceClock=null,tap=null,countAudio=null
 `+lesson+`
 return {lesson,frame:u=>{
  const beat=60/log.track.bpm
  ac.currentTime=.25+(8+u)*beat
  log.step()
 },tap:()=>tap()}
 `)
 return {log,$,...engine(...Object.values(env))}
}

const demo={id:'replay',nickname:'Rox',outfit:{dance:1},ghost:true,bars:4,slug:tracks[1].slug,
 bpm:tracks[1].bpm,mask:'11001010',seed:0,score:16,taps:[-.08,.48,3.2]}
test('ghost replays recorded taps and misses on the original song, without live network scoring',async()=>{
 const {lesson,frame,tap,log,$}=game()
 await lesson(0,3,demo.bpm,demo)
 assert.equal(log.track.slug,demo.slug)
 assert.deepEqual(log.begun,[{kind:'ghost',opponent:3,level:0,mask:demo.mask,bars:4,slug:demo.slug,bpm:demo.bpm,seed:0,target:demo.score,ghostId:demo.id}])
 assert.match($('box').heading.textContent,/Ghost battle/)
 const [,score,label,strip]=$('feet').children[1].children
 assert.match(label.textContent,/Replay/)
 frame(-.09);assert.equal(score.textContent,'0')
 frame(-.07);assert.equal(score.textContent,6)
 frame(0);tap()
 frame(3.24)
 assert.equal(score.textContent,16)
 assert.deepEqual(strip.children.slice(0,4).map(t=>t.style.background),['mint','mint','pink','gold'])
 frame(16.1)
 assert.deepEqual(log.activity,[])
 assert.deepEqual(log.coins,[10])
 assert.deepEqual(log.energy,[-15])
 assert.equal(log.finished.length,1)
 assert.equal((await log.finished[0][0].ticket).ticket,'test')
 assert.ok(Math.abs(log.finished[0][1][0])<1e-8)
 assert.deepEqual([log.result.won,log.result.pts,log.result.cpu],[false,6,16])
 log.popup.at(-1)()
 assert.equal(log.replay,demo)
})
test('a labeled eight-bar daily ghost uses the extended take and beating it awards a win',async()=>{
 const {lesson,frame,tap,log,$}=game()
 const d={...demo,house:true,slug:demo.slug+'-8',score:8,bars:8}
 await lesson(0,3,d.bpm,d)
 assert.equal(log.track.slug,d.slug)
 assert.match($('box').heading.textContent,/Daily ghost/)
 for(let i=0;i<8;i++)for(const t of [0,.5,2,3]){frame(i*4+t);tap()}
 frame(32.1)
 assert.deepEqual(log.coins,[25])
 assert.equal(log.finished[0][1].length,32)
 assert.deepEqual([log.result.won,log.result.pts,log.result.cpu],[true,100,8])
})
test('no ghost ticket, points or stamina charge for rest or an unavailable recording',async()=>{
 for(const [ready,ghost] of [[false,demo],[true,{...demo,slug:'missing'}]]){
  const {lesson,log}=game(ready)
  await lesson(0,3,ghost.bpm,ghost)
  assert.deepEqual(log.begun,[])
  assert.deepEqual(log.coins,[])
  assert.deepEqual(log.energy,[])
 }
})
test('Nova awards one validated round using the same target as the results screen',async()=>{
 const {lesson,frame,log}=game()
 await lesson(0,1)
 frame(16.05)
 assert.equal(log.begun[0].target,log.result.cpu)
 assert.ok(log.result.cpu>=70&&log.result.cpu<=85)
 assert.equal(log.finished.length,1)
 assert.deepEqual(log.activity,['battle1','round1'])
})

test('removed ghost cannot start another replay or spend stamina',async()=>{
 const {log,lesson}=game(true,false)
 await lesson(0,3,demo.bpm,demo)
 assert.equal(log.popup[1],'Recording unavailable')
 assert.equal(log.step,undefined)
 assert.deepEqual(log.energy,[])
 assert.deepEqual(log.finished,[])
})

test('an expired daily battle cannot spend stamina or start the clock',async()=>{
 for(const rival of [1,3]){
  const {log,lesson}=game(true,false)
  await lesson(0,rival,demo.bpm,rival===3?{...demo,house:true}:null)
  assert.equal(log.popup[1],'Refresh today’s battle')
  assert.equal(log.step,undefined)
  assert.deepEqual(log.energy,[])
  assert.deepEqual(log.finished,[])
 }
})
