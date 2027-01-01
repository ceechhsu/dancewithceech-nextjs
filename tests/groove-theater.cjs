const test=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const fs=require('node:fs')
const env={}
vm.runInNewContext(fs.readFileSync('district/theater.js','utf8'),env)
const {schedule,cycle,time}=env.DanceTheater
const base=Date.UTC(2027,0,1,23,30)
const ids=['IoMbeDhG9fU','Fm_BSZA6ghM','NqVhYKynIIo','-w8_n0t9lLM','GDoV9aDyNlU','CauNjt2j-BM','vl96KAUBGDU','N8HWGYxM4dI','AMbHzabzSGc']
test('Dance Theater schedules nine embeddable films every half hour',()=>{
 assert.equal(cycle,1800)
 const slots=schedule(base).program()
 assert.deepEqual(Array.from(slots,c=>c.id),ids)
 assert.ok(!slots.some(c=>c.id==='weKkAF9NdCI'))
 for(const [i,clip] of slots.entries()){
  const atStart=schedule(clip.start)
  assert.equal(atStart.current.id,clip.id)
  assert.equal(atStart.remaining,clip.length)
  assert.equal(atStart.next.id,ids[(i+1)%ids.length])
  assert.equal(schedule(clip.end-1).remaining,1)
  const gap=schedule(clip.end)
  assert.equal(gap.current,null)
  assert.equal(gap.next.start,atStart.next.start)
  assert.ok(gap.remaining>=4&&gap.remaining<=10)
  assert.equal(gap.program()[0].id,atStart.next.id)
  assert.equal(schedule(gap.next.start-1).current,null)
  assert.equal(schedule(gap.next.start).current.id,atStart.next.id)
  assert.equal(schedule(clip.start+cycle*1000).current.id,clip.id)
 }
})
test('Late arrivals see the current slot, then every other film once across midnight',()=>{
 for(let s=0;s<cycle;s++){
  const ms=base+s*1000+321
  const {current,next,remaining,program}=schedule(ms)
  assert.ok(next.start>ms)
  if(current)assert.ok(current.start<=ms&&current.end>ms)
  assert.equal(remaining,Math.ceil(((current?.end??next.start)-ms)/1000))
  const clips=program()
  assert.equal(clips[0].start,(current||next).start)
  assert.equal(new Set(clips.map(c=>c.id)).size,ids.length)
  assert.ok(clips.every((c,i)=>i===0||clips[i-1].end<c.start))
 }
 const slot=schedule(base+120000)
 assert.equal(slot.current.start,base)
 assert.equal(slot.remaining,233)
 assert.equal(schedule(base+cycle*1000).current.start,base+cycle*1000)
})
test('Marquee uses local 12-hour times, including short film start seconds',()=>{
 assert.equal(time(new Date(2027,0,2,0,0).getTime()),'12:00 AM')
 assert.equal(time(new Date(2027,0,2,12,6,20).getTime()),'12:06:20 PM')
 assert.equal(time(new Date(2027,0,2,15,6,20).getTime(),true),'3:06:20')
})
