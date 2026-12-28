const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const source=fs.readFileSync(__dirname+'/../district/city.js','utf8')
const catalog=JSON.parse(source.match(/^const catalog=(.*)$/m)[1])
const introStart=source.indexOf('function musicalIntro(')
const musicalIntro=Function(source.slice(introStart,source.indexOf('\n}',introStart)+2)+'\nreturn musicalIntro')()

test('the studio playlist has a separate cut for each of the 24 existing lesson tempos',()=>{
 const tracks=require('../district/studio-cuts.json')
 assert.equal(new Set(tracks.map(t=>t.title)).size,24)
 assert.deepEqual(catalog.map(row=>row[1]),[92,100,108,116,118,120,110,110,112,112,114,114,92,116,110,114,100,112,108,120,110,118,112,114])
 assert.equal(tracks.length,catalog.length)
 for(const [i,{title,artist,slug,bpm,bars,level,cue}] of tracks.entries()){
  assert.equal(level,i+1)
  assert.equal(bpm,catalog[i][1])
  assert.equal(bars,i<12?4:8)
  assert.ok(cue>0)
  assert.ok(title.trim())
  assert.equal(typeof artist,'string')
  assert.equal(slug,'instrumental-'+String(i+1).padStart(2,'0'))
  assert.notEqual(slug,catalog[i][5])
 }
})

// Capture actual Web Audio scheduling with synthetic durations. The private
// excerpts themselves aren't required for this test or copied into fixtures.
function schedule(bpm,bars,duration,continuous,rate=1,countStride=1){
 const beat=60/bpm,base=11.125
 const words=[.31,.44,.65,.34].map(duration=>({duration}))
 const voices=[],levels=[]
 const node=()=>({
  loop:false,playbackRate:{value:1},starts:[],stops:[],
  connect(next){this.output=next;return next},
  start(when,offset=0){this.starts.push({when,offset})},
  stop(when){this.stops.push(when)}
 })
 const src=node(),gain=node()
 gain.gain={
  setValueAtTime(value,when){levels.push({value,when})},
  linearRampToValueAtTime(value,when){levels.push({value,when})}
 }
 src.buffer={duration}
 src.playbackRate.value=rate
 const ctx={destination:{},createGain:()=>gain,createBufferSource(){const v=node();voices.push(v);return v}}
 musicalIntro(ctx,src,words,base,beat,bars,continuous,countStride)
 assert.equal(src.output,gain)
 assert.equal(gain.output,ctx.destination)
 assert.equal(src.starts.length,1)
 const countBeat=beat*countStride,start=base-4*countBeat
 assert.equal(src.starts[0].when,start)
 assert.deepEqual(src.stops,[base+bars*4*beat])
 assert.deepEqual(levels,[{value:.45,when:start},{value:.45,when:base-.08},{value:1,when:base}])
 assert.equal(voices.length,4)
 for(const [i,word] of voices.entries()){
  assert.equal(word.buffer,words[i])
  assert.equal(word.output,ctx.destination)
  assert.deepEqual(word.starts,[{when:start+i*countBeat,offset:0}])
  assert.deepEqual(word.stops,[start+(i+1)*countBeat])
  assert.ok(words[i].duration/word.playbackRate.value<=countBeat*.96+1e-9)
 }
 return src
}

test('each excerpt plays from five straight through the scored bars without wrapping',()=>{
 for(const [i,[,bpm]] of catalog.entries()){
  const bars=i<12?4:8,beat=60/bpm
  const duration=(4+bars*4)*beat
  const src=schedule(bpm,bars,duration,true)
  assert.equal(src.loop,false,'Level '+(i+1))
  assert.equal(src.starts[0].offset,0)
  assert.ok(Math.abs(src.stops[0]-src.starts[0].when-duration)<1e-9)
 }
})

test('regular lessons and generated battles still count in over their last bar',()=>{
 for(const bars of [4,8])for(const bpm of [92,113,120]){
  const beat=60/bpm,scored=bars*4*beat
  // The old loop can be rounded to a sample or carry extra encoder padding.
  for(const [seconds,mode] of [[scored-1/44100,undefined],[scored+.08,false]]){
   const src=schedule(bpm,bars,seconds,mode)
   assert.equal(src.loop,true)
   assert.equal(src.loopEnd,Math.min(seconds,scored))
   assert.equal(src.starts[0].offset,src.loopEnd-4*beat)
  }
 }
})

const picker=()=>Function(source.slice(source.indexOf('const battleVersions='),source.indexOf('async function readEdit('))+';return battleSong')()
const tracks=require('../district/studio-cuts.json')
test('solo battles use a close tempo and rotate through distinct songs',()=>{
 const pick=picker()
 assert.equal(pick([],92,4),null)
 for(let bpm=84;bpm<=120;bpm++){
  const heard=[]
  for(let i=0;i<12;i++){
   const track=pick(tracks,bpm,4)
   assert.ok(!heard.slice(-2).includes(track.title))
   assert.ok(Math.abs(track.rate-1)<=.04000001)
   assert.ok(Math.abs(track.bpm*track.rate-bpm)<1e-10)
   assert.ok(track.bars>=4)
   heard.push(track.title)
  }
 }
})
test('the shared seed selects identical uninterrupted music on both sides, including ties and rematches',()=>{
 const a=picker(),b=picker()
 for(const bars of [4,8]){
  const songs=new Set()
  for(let seed=0;seed<23*2*8*24;seed++){
   const bpm=90+seed%23
   if(seed%37===0)b(tracks,92,4) // unrelated solo history
   const track=a(tracks,bpm,bars,seed)
   assert.deepEqual(track,b(tracks,bpm,bars,seed))
   assert.ok(track.bars>=bars)
   assert.ok(Math.abs(track.rate-1)<=.04000001)
   assert.ok(Math.abs((1+bars)*240/track.bpm/track.rate-(1+bars)*240/bpm)<1e-10)
   songs.add(track.title)
  }
  assert.equal(songs.size,24)
 }
})
test('an eight-bar edit used in a four-bar round fades out on the correct clock',()=>{
 const bpm=93,beat=60/bpm,base=9
 const levels=[]
 const gain={gain:{setValueAtTime:(v,t)=>levels.push([v,t]),linearRampToValueAtTime:(v,t)=>levels.push([v,t])},connect(){}}
 const calls=[]
 const src={buffer:{duration:36*60/92},playbackRate:{value:bpm/92},connect:()=>gain,start:t=>calls.push(t),stop:t=>calls.push(t)}
 musicalIntro({createGain:()=>gain},src,[],base,beat,4,true)
 assert.deepEqual(calls,[base-4*beat,base+16*beat])
 assert.deepEqual(levels.slice(-2),[[1,base+16*beat-.08],[0,base+16*beat]])
})

test('Backpack alone gets the full-speed SNL edit on every challenge',async()=>{
 // Exercise the real round setup and edit loader up to the first UI frame.
 const setup=source.slice(source.indexOf('const battleVersions='),source.indexOf('function compose('))
 const start=source.indexOf('async function lesson(')
 const init=source.slice(start,source.indexOf(' if(id!==run||!box.open)return',start))
 const requests=[]
 const fetch=async path=>{
  requests.push(path)
  return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}
 }
 const game=Function('instrumentals','fetch',setup+`
 let run=0,ac=null
 const sound=false,box={dataset:{},classList:{remove(){}}},streetAudio={pause(){}}
 const $=()=>({}),readyToDance=()=>true,quiet=()=>{}
 class AudioContext{resume(){} close(){} async decodeAudioData(){return {duration:10}}}
 `+init+`
 return {track,bpm,bars,beat,times}
 }
 return {lesson,signatureBattle}
 `)(tracks,fetch)
 for(const opponent of [0,1,2,3,6])assert.equal(game.signatureBattle(tracks,opponent),null)
 assert.equal(game.signatureBattle([],4),null)
 assert.equal(game.signatureBattle(tracks,4,{seed:0}),null)
 let previous
 for(let i=0;i<8;i++){
  const {track,bpm,bars,beat,times}=await game.lesson(0,4)
  assert.equal(requests[i],'/groove/music/instrumental-swish-swish-snl.mp3')
  assert.equal(track.title,'Swish Swish')
  assert.deepEqual([bpm,bars,beat,track.rate],[120,4,.5,1])
  assert.equal(times[0],0)
  assert.ok(times.at(-1)<16)
  assert.notDeepEqual(times,previous)
  previous=times
  const src=schedule(bpm,bars,10,true)
  assert.equal(src.loop,false)
  assert.equal(src.stops[0]-src.starts[0].when,10)
 }
})

test('Dead Fool plays 8 bars at the natural pulse after one unscored count-in',async()=>{
 const setup=source.slice(source.indexOf('const battleVersions='),source.indexOf('function compose('))
 const start=source.indexOf('async function lesson(')
 const init=source.slice(start,source.indexOf(' if(id!==run||!box.open)return',start))
 const requests=[]
 const fetch=async path=>{requests.push(path);return {ok:true,arrayBuffer:async()=>new ArrayBuffer(1)}}
 const play=Function('instrumentals','fetch',setup+`
 let run=0,ac=null
 const sound=false,box={dataset:{},classList:{remove(){}}},streetAudio={pause(){}}
 const $=()=>({}),readyToDance=()=>true,quiet=()=>{}
 class AudioContext{resume(){} close(){} async decodeAudioData(){return {duration:25.03477}}}
 `+init+`
 return {bars,bpm,beat,times,track}
 }
 return {lesson,signatureBattle,readEdit}
 `)(tracks,fetch)
 assert.equal(play.signatureBattle([],5),null)
 assert.equal(play.signatureBattle(tracks,5,{seed:0}),null)
 let prev
 for(const tempo of [undefined,104,120]){
  const {bars,bpm,beat,times,track}=await play.lesson(0,5,tempo)
  assert.deepEqual([bars,bpm,track.rate,track.countStride??1],[8,86.28,1,1])
  assert.equal(requests.at(-1),'/groove/music/instrumental-bye-bye-bye.mp3')
  assert.equal(times[0],0)
  assert.notDeepEqual(times,prev)
  prev=times
  assert.deepEqual([...new Set(times.map(t=>Math.floor(t/4)+1))],[1,2,3,4,5,6,7,8])
  assert.ok(times.at(-1)<32)
  assert.equal(times.length,40)
  const src=schedule(bpm,bars,25.03477,true,track.rate,track.countStride)
  assert.equal(src.loop,false)
  assert.equal(src.starts[0].offset,0)
  assert.ok(Math.abs(src.stops[0]-src.starts[0].when-36*beat)<1e-9)
  await assert.rejects(play.readEdit({decodeAudioData:async()=>({duration:32*beat})},track),/Incomplete edit/)
 }
})
test('Dead Fool moves through the demo, count-in and four phrases without wrapping or rewinding',()=>{
 const fn=Function(source.slice(source.indexOf('function goodbyePose('),source.indexOf('function performMove('))+';return goodbyePose')()
 assert.equal(fn(-9),-13)
 for(let i=-8.5*32;i<-4*32;i++)assert.ok(fn((i+1)/32)>fn(i/32))
 // All 512 samples of the scored dance stay at their original timestamps.
 for(let i=-4*16;i<512;i++)assert.equal(fn(i/16),i/8)
 for(const end of [31.99,32,33])assert.equal(fn(end),63.875)
})

test('Nova and Rio have dedicated solo themes across all 34 tempo choices and rematches',async()=>{
 const setup=source.slice(source.indexOf('const battleVersions='),source.indexOf('function compose('))
 const start=source.indexOf('async function lesson(')
 const init=source.slice(start,source.indexOf(' if(id!==run||!box.open)return',start))
 const play=Function('instrumentals',setup+`
 let run=0,ac=null
 const sound=false,box={dataset:{},classList:{remove(){}}},streetAudio={pause(){}}
 const $=()=>({}),readyToDance=()=>true,quiet=()=>{}
 class AudioContext{resume(){} close(){} async decodeAudioData(duration){return {duration}}}
 async function fetch(path){
  const match=path.match(/instrumental-(02|08)(?:-(\\d+))?\\.mp3$/)
  if(!match)throw Error('unexpected edit '+path)
  const bpm=Number(match[2]||instrumentals[Number(match[1])-1].bpm)
  return {ok:true,arrayBuffer:async()=>240*(match[2]?9:5)/bpm}
 }
 `+init+`
 return {bpm,bars,beat,track,times}
 }
 return {lesson,rivalEdit}
 `)(tracks)
 assert.equal(play.rivalEdit([],1,92),null)
 for(const id of [0,3,4,5,6])assert.equal(play.rivalEdit(tracks,id,110),null)
 for(const [id,title,min] of [[1,'Too Close',84],[2,'Humpin’ Around',104]]){
  const files=new Set()
  for(let tempo=min;tempo<=min+16;tempo++){
   const {track,bars,bpm,times}=await play.lesson(0,id,tempo)
   assert.deepEqual([track.title,bars,bpm,times[0]],[title,4,tempo,0])
   assert.ok(times.at(-1)<16)
   assert.ok(Math.abs(track.bpm*track.rate-bpm)<1e-10)
   assert.ok(Math.abs(track.rate-1)<.031)
   assert.ok(track.bars>=bars)
   files.add(track.slug)
  }
  assert.equal(files.size,4)
  const first=await play.lesson(0,id),next=await play.lesson(0,id)
  assert.equal(first.track.title,title)
  assert.equal(next.track.title,title)
  assert.notEqual(first.bpm,next.bpm)
  assert.notDeepEqual(first.times,next.times)
 }
})
