import assert from 'node:assert/strict'
import test from 'node:test'
import { canPlay, resumeLevel, readPass } from './access'
import { lessons } from './lessons'

test('guests can replay only Level 1, even with old local passes for the entire studio',()=>{
  for(const scores of [[],[94],[95],Array(lessons.length).fill(100)]) {
    assert.equal(resumeLevel(scores,false),0)
    for(let i=0;i<lessons.length;i++) assert.equal(canPlay(scores,i,false),i===0)
  }
})

test('sign-in keeps the level thresholds, previous unlocks and final level cap',()=>{
  assert.equal(canPlay([69],1,true),false)
  assert.equal(canPlay([70],1,true),true)
  assert.equal(canPlay([100,74,100],3,true),false)
  assert.equal(resumeLevel([99,95,79],true),2)
  assert.equal(resumeLevel(Array(12).fill(95),true),12)
  assert.equal(canPlay(Array(12).fill(100),12,true),true)
  assert.equal(resumeLevel(Array(24).fill(100),true),23)
  assert.equal(canPlay(Array(24).fill(100),24,true),false)
})

test('only a recent matching sign-in return can carry Level 1 taps, never a claimed score',()=>{
  const id='ff094e45-4e32-432f-b120-112f38f73689'
  const now=Date.now()
  const item={id,taps:[0,655],created:now}
  const data=JSON.stringify({...item,levelId:12,score:100})
  assert.deepEqual(readPass(data,id,now),{id,levelId:1,type:'attempt',taps:item.taps})
  assert.equal(readPass(data,null,now),null)
  assert.equal(readPass(data,'different',now),null)
  assert.equal(readPass(data,id,now+3600000),null)
  assert.equal(readPass(data,id,now-1),null)
  for(const bad of ['{',null,'{}',JSON.stringify({...item,taps:['0']}),JSON.stringify({...item,taps:Array(251).fill(0)})])
    assert.equal(readPass(bad,id,now),null)
})
