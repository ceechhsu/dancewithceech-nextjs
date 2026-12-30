const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const source=fs.readFileSync(__dirname+'/../district/city.js','utf8')
const catalog=JSON.parse(source.match(/^const catalog=(.*)$/m)[1])
const introStart=source.indexOf('function musicalIntro(')
const musicalIntro=Function(source.slice(introStart,source.indexOf('\n}',introStart)+2)+'\nreturn musicalIntro')()

test('studio songs set their own native tempos without changing the fallback charts',()=>{
 const tracks=require('../district/studio-cuts.json')
 assert.equal(new Set(tracks.map(t=>t.title)).size,24)
 assert.deepEqual(catalog.map(row=>row[1]),[92,100,108,116,118,120,110,110,112,112,114,114,92,116,110,114,100,112,108,120,110,118,112,114])
 assert.equal(tracks.length,catalog.length)
 const apply=Function('catalog','$',source.slice(source.indexOf('const instrumentals=JSON.parse('),source.indexOf('let studio=0')))
 const chart=structuredClone(catalog)
 apply(chart,key=>key==='studioCuts'?{textContent:JSON.stringify(tracks)}:null)
 assert.deepEqual(chart.map(row=>row[1]),[100.00574, 99.373604, 104.005109, 112.985979, 121.998576, 125.054849, 104.99257, 110.256669, 106.282134, 105.004145, 105.998922, 115.037791, 97.017548, 115.991944, 104.810232, 115.003498, 101.887631, 105.00197, 101.013637, 122.003286, 102.981142, 123.990639, 106.004914, 108.702503])
 for(const [i,{title,artist,slug,bpm,bars,level,cue}] of tracks.entries()){
  assert.equal(level,i+1)
  assert.equal(bpm,chart[i][1])
  assert.equal(bars,i<12?4:8)
  assert.ok(cue>0)
  assert.ok(title.trim())
  assert.equal(typeof artist,'string')
  assert.equal(slug,'instrumental-native-'+String(i+1).padStart(2,'0'))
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
 for(const [i,{bpm}] of tracks.entries()){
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

const picker=()=>Function(source.slice(source.indexOf('function tempoLabel('),source.indexOf('async function readEdit('))+';return battleSong')()
const tracks=require('../district/studio-cuts.json')
test('unseeded battles rotate songs at their native tempo',()=>{
 const pick=picker(),heard=[]
 assert.equal(pick([],4),null)
 for(let i=0;i<50;i++){
  const track=pick(tracks,4)
  assert.ok(!heard.slice(-2).includes(track.title))
  assert.equal(track,tracks[track.level-1])
  heard.push(track.title)
 }
})
test('both players use the same take, bar count and tempo regardless of other battles',()=>{
 const a=picker(),b=picker()
 for(const bars of [4,8]){
  const songs=new Set()
  for(let seed=0;seed<23*2*8*24;seed++){
   if(seed%37===0)b(tracks,4)
   const track=a(tracks,bars,seed)
   assert.deepEqual(track,b(tracks,bars,seed))
   const original=tracks[Math.floor(seed/368)]
   assert.equal(track.bpm,original.bpm)
   assert.equal(track.slug,original.slug+(bars>original.bars?'-8':''))
   assert.ok(track.bars>=bars)
   assert.equal(track.rate??1,1)
   songs.add(track.title)
  }
  assert.equal(songs.size,24)
 }
})
test('an eight-bar edit used in a four-bar round fades out on the correct clock',()=>{
 const bpm=92,beat=60/bpm,base=9
 const levels=[]
 const gain={gain:{setValueAtTime:(v,t)=>levels.push([v,t]),linearRampToValueAtTime:(v,t)=>levels.push([v,t])},connect(){}}
 const calls=[]
 const src={buffer:{duration:36*60/92},playbackRate:{value:1},connect:()=>gain,start:t=>calls.push(t),stop:t=>calls.push(t)}
 musicalIntro({createGain:()=>gain},src,[],base,beat,4,true)
 assert.deepEqual(calls,[base-4*beat,base+16*beat])
 assert.deepEqual(levels.slice(-2),[[1,base+16*beat-.08],[0,base+16*beat]])
})

test('Backpack alone gets the full-speed SNL edit on every challenge',async()=>{
 // Exercise the real round setup and edit loader up to the first UI frame.
 const setup=source.slice(source.indexOf('function tempoLabel('),source.indexOf('function compose('))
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
 const setup=source.slice(source.indexOf('function tempoLabel('),source.indexOf('function compose('))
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

test('Nova and Rio replay all 36 daily street and ghost songs at native speed without changing seeded duels',async()=>{
 const setup=source.slice(source.indexOf('function tempoLabel('),source.indexOf('function compose('))
 const start=source.indexOf('async function lesson(')
 const init=source.slice(start,source.indexOf(' if(id!==run||!box.open)return',start))
 const careerData={ghosts:[]}
 const extra=['toprock','tutting','partymachine'].flatMap(name=>require('../district/'+name+'-cuts.json'))
 const all=[...tracks,...extra]
 assert.equal(new Set(all.map(t=>t.slug)).size,36)
 const catalogSetup=source.slice(source.indexOf('const handCuts='),source.indexOf('function handTrack('))
 const play=Function('instrumentals','catalog','careerData','extra',catalogSetup+setup+`
 let run=0,ac=null
 const canPlayLesson=()=>true,moves=[],studio=0,sound=false,box={dataset:{},classList:{remove(){}}},streetAudio={pause(){}}
 function $(id){return id==='handCuts'?{textContent:JSON.stringify(extra)}:{}}
 const readyToDance=()=>true,quiet=()=>{}
 class AudioContext{state='running'; get currentTime(){return performance.now()/1000} async resume(){} close(){} async decodeAudioData(duration){return {duration}}}
 async function fetch(path){
  const t=rivalTracks.find(t=>path.endsWith(t.slug+'.mp3')||path.endsWith(t.slug+'-8.mp3'))
  if(!t)throw Error('unexpected edit '+path)
  return {ok:true,arrayBuffer:async()=>240*(1+(path.endsWith('-8.mp3')?8:t.bars))/t.bpm}
 }
 `+init+`
 return {bpm,bars,beat,track,times,music}
 }
 return {lesson,rivalEdit,tempoLabel}
 `)(tracks,catalog,careerData,extra)
 assert.equal(play.rivalEdit([],1),null)
 for(const id of [0,3,4,5,6])assert.equal(play.rivalEdit(tracks,id),null)
 for(const id of [1,2]){
  for(const t of all){
   const g={id:id===1?'practice-nova':'practice-rio',house:true,ghost:true,slug:t.slug,bpm:t.bpm,bars:4,mask:id===1?'10101100':'10101101'}
   careerData.ghosts=[g]
   const {track,bars,bpm,times,beat,music}=await play.lesson(0,id,88)
   assert.deepEqual([track.title,bars,bpm,times[0]],[t.title,4,t.bpm,0])
   assert.ok(times.at(-1)<16)
   assert.equal(times.length,id===1?16:20)
   assert.equal(beat,60/t.bpm)
   assert.equal(track.bpm,bpm)
   assert.ok(Math.abs(music.duration-(t.bars+1)*4*beat)<1e-9)
   for(const retry of [await play.lesson(0,id),await play.lesson(0,3,t.bpm,g)]){
    assert.deepEqual(retry.times,times)
    assert.equal(retry.track.slug,t.slug)
    assert.equal(retry.bpm,bpm)
   }
  }
 }
 for(const [i,t] of tracks.entries()){
  const result=await play.lesson(i)
  assert.equal(result.beat,60/t.bpm)
  for(const bars of [4,8]){
   const seed=i*368+143
   const duel=await play.lesson(0,3,90,{seed,bars})
   assert.deepEqual([duel.bpm,duel.bars,duel.track.title],[t.bpm,bars,t.title])
  }
 }
 const guided=await play.lesson(0,6,92,null,null,true)
 assert.equal(guided.bpm,guided.track.bpm)
 assert.equal(play.tempoLabel(99.373604),'99.37 BPM')
})

// The music itself stays local. Each entry records the measured first scored
// barline (ms, 20 ms detection frames) and the digest of that exact audition.
// The timestamps come from listening and downbeat detection, never from BPM.
test('the spoken count leads to the verified musical one in each packaged edit',()=>{
 const markers=require('./groove-downbeats.json')
 const {createHash}=require('node:crypto')
 const {signatureBattle,cutForBars}=Function(source.slice(source.indexOf('function tempoLabel('),source.indexOf('async function readEdit('))+';return {signatureBattle,cutForBars}')()
 const clips=[...tracks,...tracks.filter(t=>t.bars===4).map(t=>cutForBars(t,8)),signatureBattle(tracks,4),signatureBattle(tracks,5)]
 const file=t=>__dirname+'/../district/music/'+t.slug+'.mp3'
 const packaged=clips.some(t=>fs.existsSync(file(t)))
 assert.deepEqual(clips.map(t=>t.slug).sort(),Object.keys(markers).sort())
 for(const t of clips){
  const [oneMs,digest]=markers[t.slug]
  const beat=60/t.bpm
  const src=schedule(t.bpm,t.bars,(t.bars+1)*4*beat,true,t.rate??1,t.countStride??1)
  const {when:start,offset}=src.starts[0]
  const one=src.stops[0]-t.bars*4*beat
  const position=(one-start)*src.playbackRate.value+offset
  assert.ok(Math.abs(position-oneMs/1000)<beat*.1,t.slug+' first tap outside the Perfect window')
  if(packaged){
   assert.ok(fs.existsSync(file(t)),t.slug+' missing from local pack')
   assert.equal(createHash('sha256').update(fs.readFileSync(file(t))).digest('hex'),digest,t.slug+' changed. Recheck the downbeat before updating its marker.')
  }
 }
})
