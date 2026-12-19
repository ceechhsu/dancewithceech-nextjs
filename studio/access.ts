import { canEnter, nextLevel, guestLimit } from './lessons'

// Guest access stops at the current cap. Account saves also require server replay.
export function canPlay(scores:readonly number[], index:number, signedIn:boolean) {
  return (index<guestLimit() || signedIn) && canEnter(scores,index)
}
export function resumeLevel(scores:readonly number[], signedIn:boolean) {
  return signedIn ? nextLevel(scores) : Math.min(nextLevel(scores),guestLimit()-1)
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

// The marker binds the first round to this tab's OAuth return. Neither a
// claimed score nor a level number from storage can grant account progress.
export function readHandoff(raw:string|null, marker:string|null, now:number) {
  const first=readPass(raw,marker,now)
  if(!first || !raw) return []
  const second=JSON.parse(raw).second
  const next=second && readPass(JSON.stringify(second),second.id,now)
  return next && next.id!==first.id ? [first,{...next,levelId:2}] : [first]
}
