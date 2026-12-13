import { canEnter, nextLevel } from './lessons'

// Scores remain visible in guest history. Only account progress grants access.
export function canPlay(scores:readonly number[], index:number, signedIn:boolean) {
  return (index===0 || signedIn) && canEnter(scores,index)
}
export function resumeLevel(scores:readonly number[], signedIn:boolean) {
  return signedIn ? nextLevel(scores) : 0
}

export const passKey='beatfirst-studio-v2/continue-1'
export type GuestPass={id:string,taps:number[],created:number}
// Only a matching same-tab return can submit the selected round. The server
// replays its taps just like a signed-in round and enforces the pass threshold.
export function readPass(raw:string|null, marker:string|null, now:number) {
  if(!raw || !marker || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(marker)) return null
  try {
    const item:GuestPass=JSON.parse(raw)
    if(item.id!==marker || !Number.isSafeInteger(item.created) || item.created>now ||
       now-item.created>15*60_000 || !Array.isArray(item.taps) || item.taps.length>250 ||
       !item.taps.every(Number.isFinite)) return null
    return {type:'attempt',levelId:1,id:item.id,taps:item.taps}
  } catch { return null }
}
