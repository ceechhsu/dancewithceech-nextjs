import { test } from 'node:test'
import assert from 'node:assert/strict'
import { accountRewards } from './points'

test('preserves lifetime points and streak, adding only Studio rounds and distinct level passes',()=>{
  const rewards={points:125,currentStreak:2,bestStreak:7,checkInDate:'2026-12-12',checkedInToday:true,restarted:false}
  const visit={rewards,checkInAwarded:true}
  assert.equal(accountRewards(visit,{attemptCount:0,bestScores:{}}).points,125)
  const scored={attemptCount:4,bestScores:{1:70,2:100,3:79}}
  assert.deepEqual(accountRewards(visit,scored),{points:205,streak:2,best:7,awarded:true,restarted:false})
  assert.equal(accountRewards({...visit,checkInAwarded:false},scored).points,205)
})
