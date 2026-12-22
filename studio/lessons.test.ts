import assert from 'node:assert/strict'
import test from 'node:test'
import { advanceRound, summarize, tapRound } from '../src/components/beatfirst-preview/engine'
import { chart, canEnter, readBests, recordBest, lessons, nextLevel, passed, progressKey, slotAt } from './lessons'
import { createStudioRound, dancerFrame } from './round'
import charts from '../src/lib/beatfirst-studio-charts.json'

const expected = [
  '10101010','10101110','11101010','10111010',
  '10101011','11101110','11001100','00110011',
  '10110110','11011010','11001110','11100110',
]
function perform(level: number, skip=-1) {
  let r = chart(level)
  for (const [i,note] of r.notes.entries()) if(i!==skip) r=tapRound(r,note.atMs).round
  return advanceRound(r,r.durationMs)
}

test('the first five lessons count every number and teach the requested offbeats in order',()=>{
  const demos=[[0,1,2,3],[0,1,2,2.5,3],[0,.5,1,2,3],[0,1,1.5,2,3],[0,1,2,3,3.5]]
  const hints=['Tap once on each count.','Add an “and” after 3.','Add an “and” after 1.','Add an “and” after 2.','Add an “and” after 4.']
  for(const [level,bar] of demos.entries()){
    const song=lessons[level]
    assert.deepEqual(song.demoOffsets,bar)
    assert.equal(song.hint,hints[level])
    assert.equal(song.demoBars,1)
    assert.equal(song.masks.join(''),expected[level].repeat(4))
    const full=chart(level)
    assert.equal(full.notes.length,level===0?16:20)
    assert.equal(summarize(perform(level)).hits,full.notes.length)
    for(const count of [0,1,2,3]) assert(bar.includes(count))
  }
  const first=lessons[0]
  assert.equal(first.name,'Steady beat')
  assert.equal(first.id,'concrete-pocket')
  assert.equal(first.bpm,92)
  assert.equal(first.move,'Two-Step')
  assert.deepEqual(chart(0),{...createStudioRound(92),levelId:1})
  for(const i of [1,2,3,4]) {
    const rhythm=chart(i)
    const quarters=advanceRound(Array.from({length:16},(_,k)=>k*rhythm.durationMs/16).reduce(
      (r,time)=>tapRound(r,time).round,rhythm),rhythm.durationMs)
    assert.equal(summarize(quarters).score,80)
    assert.equal(passed(summarize(quarters).score,i),i<4)
    assert.equal(summarize(perform(i,1)).score,95)
  }
})

test('level 5 spaces 4, the and, and the next 1 equally at every bar line',()=>{
  const {notes,durationMs}=chart(4)
  const halfBeat=durationMs/32
  for (let bar=0;bar<4;bar++) {
    const four=notes[bar*5+3].atMs
    const and=notes[bar*5+4].atMs
    const nextOne=notes[bar*5+5]?.atMs??durationMs
    assert(Math.abs(and-four-halfBeat)<1e-6)
    assert(Math.abs(nextOne-and-halfBeat)<1e-6)
  }
})

test('twelve songs, demos, visuals and full scoring charts share every exact target and rest',()=>{
  assert.equal(lessons.length,24)
  assert.deepEqual(lessons.slice(0,12).map(l=>l.title),['Concrete Pocket','Sunset Bounce','Mirrorball','After Hours','Mango Steps','Velvet Circuit','Side Street','Blue Current','Copper Rush','Skyline Sprint','Turbo Shuffle','Victory Lap'])
  assert.deepEqual(lessons.map(({bpm,offsets,beats})=>({bpm,offsets,beats})), charts)
  for (const [level, pattern] of expected.entries()) {
    const r=chart(level), interval=60000/[92,100,108,116,118,120,110,110,112,112,114,114][level]
    const bars=pattern.repeat(4)
    const offsets=Array.from(bars).flatMap((bit,i)=>bit==='1'?[i/2]:[])
    const lesson=lessons[level]
    const block=Math.floor(level/4)
    assert.equal(lesson.move,['Two-Step','Roger Rabbit','Running Man'][block])
    assert.equal(lesson.motionKey,['two-step','roger-rabbit','running-man'][block])
    assert.equal(lesson.demoBars,1)
    assert.deepEqual(lesson.demoOffsets,offsets.filter(t=>t<4))
    assert.equal(r.durationMs,16*interval)
    assert.deepEqual(r.notes.map(n=>n.atMs),offsets.map(p=>p*interval))
    const end=r.notes.at(-1)!.atMs+179
    assert(end<r.durationMs)
    assert.equal(tapRound(advanceRound(r,end),end).round.notes.at(-1)!.status,'hit')
    const perfect=perform(level)
    assert.equal(summarize(perfect).score,100)
    for (let slot=0;slot<32;slot++) {
      const {bar,index,target}=slotAt(lesson,slot/2+.01)
      assert.equal(bar,Math.floor(slot/8))
      assert.equal(index,slot%8)
      assert.equal(target,bars[slot]==='1')
      assert.equal(lesson.noteAtSlot[slot],offsets.indexOf(slot/2))
      const frame=dancerFrame(perfect,slot/2*interval)
      assert.equal(frame.row,Math.floor(slot/2))
      assert.equal(frame.column,slot%2*4)
      assert.deepEqual(dancerFrame(r,slot/2*interval,true),frame)
    }
  }
})

test('levels 6–8 teach paired offbeats, then rest on alternating whole counts',()=>{
  const sixth=lessons[5]
  assert.equal(sixth.id,'velvet-circuit')
  assert.deepEqual(sixth.demoOffsets,[0,.5,1,2,2.5,3])
  assert.deepEqual(lessons[6].demoOffsets,[0,.5,2,2.5])
  assert.deepEqual(lessons[7].demoOffsets,[1,1.5,3,3.5])
  for (const i of [6,7]) {
    const r=chart(i)
    assert.equal(r.notes.length,16)
    const beat=r.durationMs/16
    for(let row=0;row<16;row++) {
      const rest=row%2!==i%2
      for(const half of [0,.5]){
        const time=(row+half)*beat
        assert.equal(dancerFrame(r,time,true).pose,rest?'rest':'accent')
        assert.equal(tapRound(r,time).feedback,rest?'Off beat':'Perfect')
      }
    }
  }
})

test('levels 9–12 have five taps per bar with gentle tempo steps',()=>{
  assert.equal(new Set(lessons.slice(0,12).map(l=>l.masks.join(''))).size,12)
  for (let i=8;i<12;i++) {
    const {masks,bpm}=lessons[i]
    assert.equal(new Set(masks).size,1)
    assert.equal(summarize(perform(i,1)).score,95)
    assert.doesNotMatch(masks.join(''),/1111|000/)
    for(const mask of masks) assert.equal(mask.replaceAll('0','').length,5)
    assert(bpm>=lessons[i-1].bpm && bpm<=lessons[i-1].bpm+2)
    assert(bpm<=lessons[5].bpm)
  }
})

test('each threshold is inclusive, and the final level cannot run past the end',()=>{
  const low = summarize(perform(0,1))
  assert.equal(low.score,94)
  assert.equal(passed(low.score),true)
  const onGate = summarize(perform(2,1))
  assert.equal(onGate.score,95)
  assert.equal(passed(onGate.score),true)
  assert.equal(nextLevel([low.score]),1)
  assert.equal(nextLevel([95,95,onGate.score]),3)
  assert.equal(nextLevel([100,100,100,100]),4)
  assert.equal(nextLevel(Array(10).fill(95)),10)
  assert.equal(nextLevel(Array(11).fill(95)),11)
  assert.equal(nextLevel(Array(12).fill(95)),12)
  assert.equal(canEnter(Array(12).fill(100),12),true)
  for(let level=0;level<lessons.length;level++) {
    const scores=Array(level).fill(95)
    assert.equal(canEnter(scores,level),true)
    const cutoff = [70,75,80,80,85,85,90,90][level] ?? 95
    assert.equal(passed(cutoff-1,level),false)
    assert.equal(passed(cutoff,level),true)
    assert.equal(canEnter([...scores,cutoff-1],level+1),false)
    assert.equal(canEnter([...scores,cutoff],level+1),level<23)
  }
  for (const score of [94.9,101,NaN,Infinity]) assert.equal(passed(score),false)
  assert.equal(canEnter([100],2),false)
  assert.equal(canEnter([100],1),true)
  const saved=new Map(['concrete-pocket','sunset-bounce','mirrorball','after-hours'].map(id=>['beatfirst-studio-v2/lessons-1/'+id,'95']))
  const old=readBests(key=>saved.get(key)??null)
  assert.equal(nextLevel(old),4)
  assert.equal(canEnter(old,5),false)
  for (const id of ['mango-steps','velvet-circuit','side-street','blue-current','copper-rush','skyline-sprint'])
    saved.set('beatfirst-studio-v2/lessons-1/'+id,'100')
  const ten=readBests(key=>saved.get(key)??null)
  assert.deepEqual(ten,[95,95,95,95,100,100,100,100,100,100])
  assert.equal(nextLevel(ten),10)
  assert.equal(canEnter(ten,11),false)
  for (const id of ['turbo-shuffle','victory-lap']) saved.set('beatfirst-studio-v2/lessons-1/'+id,'95')
  const reads:string[]=[]
  const complete=readBests(key=>{ reads.push(key); return saved.get(key)??null })
  assert.deepEqual(reads,[...saved.keys(),progressKey(12)])
  assert.equal(complete.length,12)
  assert.equal(nextLevel(complete),12)
  assert.equal(canEnter([100,100,100,100],-1),false)
})

test('old free-track records, holes and incomplete rounds cannot open later lessons',()=>{
  const store = new Map([['beatfirst-studio-v2/concrete-pocket','100'],[progressKey(1),'100'],[progressKey(0),'101']])
  const fresh = () => readBests(k=>store.get(k)??null)
  assert.deepEqual(fresh(),[])
  assert.throws(()=>recordBest(fresh(),2,perform(2)))
  assert.throws(()=>recordBest(fresh(),0,chart(0)))
  assert.throws(()=>recordBest([],0,perform(3)))
  assert.throws(()=>chart(24),RangeError)
  assert.equal(nextLevel(recordBest([],0,perform(0,1))),1)
  store.delete(progressKey(1))
  for(let i=0;i<lessons.length;i++) {
    assert.equal(nextLevel(fresh()),i)
    const recorded=recordBest(fresh(),i,perform(i))
    store.set(progressKey(i),String(recorded[i]))
    assert.equal(fresh()[i],100)
    assert.deepEqual(recordBest(fresh(),i,perform(i,1)),fresh())
  }
  assert.equal(fresh().length,24)
})

test('accent on an offbeat, missing the next one and following a rest all use the original 16 foot contacts',()=>{
  const t=60000/108
  const r=perform(2,1)
  assert.equal(dancerFrame(r,.30*t).pose,'accent')
  assert.deepEqual(dancerFrame(r,.95*t),{row:0,column:2,pose:'recovery'})
  assert.equal(dancerFrame(r,1.02*t).pose,'accent')
  const final=perform(7)
  for(let i=0;i<128;i++) {
    const {row,column,pose}=dancerFrame(final,final.durationMs*i/128)
    assert.equal(row,Math.floor(i/8))
    assert.equal(column,i%8)
    if (row%2===0) assert.equal(pose,'rest')
  }
  assert.deepEqual(dancerFrame(final,final.durationMs-.1),{row:15,column:7,pose:'accent'})
  const early = tapRound(chart(2),.5*t-45).round
  assert.notEqual(dancerFrame(early,.45*t).pose,'accent')
  assert.deepEqual(dancerFrame(early,.51*t),{row:0,column:4,pose:'accent'})
})

test('endurance uses the new sequence and adds three locking moves and preserves the demo, chart and rests',()=>{
  assert.equal(new Set(lessons.map((_,i)=>progressKey(i))).size,24)
  for(let i=0;i<12;i++){
    const short=lessons[i], long=lessons[i+12]
    assert.equal(long.audioId,String(i+13))
    assert.equal(long.bpm,[92,116,110,114,100,112,108,120,110,118,112,114][i])
    assert.equal(long.id,short.id+'-endurance')
    assert.equal(long.sourceIndex,i)
    const block=Math.floor(i/4)
    assert.equal(long.move,['Twirl & Lock','Leo Walk','Skeeter Rabbit → Scooby Doo'][block])
    assert.equal(long.motionKey,['twirl-and-lock','leo-walk','skeeter-to-scooby'][block])
    for (const key of ['hint','name','demoBars','demoOffsets'] as const)
      assert.deepEqual(long[key],short[key])
    assert.equal(long.beats,32)
    assert.deepEqual(long.masks,[...short.masks,...short.masks])
    assert.deepEqual(long.offsets,[...short.offsets,...short.offsets.map(x=>x+16)])
    const a=chart(i), b=chart(i+12), complete=perform(i+12)
    assert.equal(b.durationMs,32*(60000/long.bpm))
    assert.equal(b.notes.length,2*a.notes.length)
    const perfect=summarize(complete)
    assert.equal(perfect.score,100)
    assert.equal(perfect.bestStreak,b.notes.length)
    const half=b.notes.slice(0,a.notes.length).reduce((r,n)=>tapRound(r,n.atMs).round,b)
    assert.equal(summarize(advanceRound(half,b.durationMs)).score,50)
    assert.throws(()=>recordBest(Array(i+12).fill(100),i+12,half))
    for(let slot=0;slot<64;slot++){
      const offset=slot/2
      const sample=slotAt(long,offset)
      assert.equal(sample.target,slotAt(short,offset%16).target)
      assert.equal(sample.bar,Math.floor(slot/8))
      assert.equal(dancerFrame(complete,offset*b.durationMs/32).row,Math.floor(offset))
    }
  }
})
