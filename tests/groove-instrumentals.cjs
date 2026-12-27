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

// Capture actual Web Audio scheduling with synthetic durations. The audio
// excerpts themselves aren't required for this test or copied into fixtures.
function schedule(bpm,bars,duration,continuous){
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
 const ctx={destination:{},createGain:()=>gain,createBufferSource(){const v=node();voices.push(v);return v}}
 musicalIntro(ctx,src,words,base,beat,bars,continuous)
 assert.equal(src.output,gain)
 assert.equal(gain.output,ctx.destination)
 assert.equal(src.starts.length,1)
 const start=base-4*beat
 assert.equal(src.starts[0].when,start)
 assert.deepEqual(src.stops,[base+bars*4*beat])
 assert.deepEqual(levels,[{value:.45,when:start},{value:.45,when:base-.08},{value:1,when:base}])
 assert.equal(voices.length,4)
 for(const [i,word] of voices.entries()){
  assert.equal(word.buffer,words[i])
  assert.equal(word.output,ctx.destination)
  assert.deepEqual(word.starts,[{when:start+i*beat,offset:0}])
  assert.deepEqual(word.stops,[start+(i+1)*beat])
  assert.ok(words[i].duration/word.playbackRate.value<=beat*.96+1e-9)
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
