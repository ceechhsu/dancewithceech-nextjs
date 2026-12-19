import type { EngagementRewards } from '../src/components/beatfirst-preview/progress'
import { cleared } from './lessons'

// The shared check-in already counts V1 rounds and daily bonuses. Add only
// confirmed Studio results. Local retries, guest rounds and taps earn nothing here.
export function accountRewards(
  checkIn:{rewards:EngagementRewards,checkInAwarded:boolean},
  progress:{attemptCount:number,bestScores:Record<string,number>},
) {
  const { rewards,checkInAwarded }=checkIn
  const earned=progress.attemptCount*10+Object.entries(progress.bestScores).filter(([level,score])=>cleared(score,Number(level)-1)).length*20
  return { points:rewards.points+earned,streak:rewards.currentStreak,best:rewards.bestStreak,
    awarded:checkInAwarded,restarted:rewards.restarted }
}
