import { type Round, summarize } from '../src/components/beatfirst-preview/engine'
import endurance from './endurance.json'
import { intro, advanced } from './catalog'
import { createChartRound, ROUND_BEATS } from './round'

import { required } from '../src/lib/beatfirst-trial'
export const PASS = 95
// Per document, configured from the authenticated Studio response.
let trial = false, earned:number[] = []
export function configureRules(active:boolean, saved:number[] = []) { trial=active; earned=saved }
export const guestLimit=()=>trial ? 2 : 1
export const target=(index:number)=>required(index+1,trial)
export const cleared=(score:number,index:number)=>valid(score) && score>=required(index+1,trial || earned.includes(index+1))
// Each four-count bar has eight slots, half a beat apart.
// Read these masks left to right as "1 & 2 & 3 & 4 &".
function addedTaps(name:string,mask:string) {
  const counts=[1,2,3,4].filter(n=>mask[n*2-1]==='1')
  return {name,mask,hint:'Add an “and” after '+counts.join(' and ')+'.'}
}
const phrases = [
  { name:'Steady beat', mask:'10101010', hint:'Tap once on each count.' },
  addedTaps('One extra tap','10101110'),
  addedTaps('Early double','11101010'),
  addedTaps('Middle double','10111010'),
] as const
const higherPhrases = [
  addedTaps('Four and',advanced[0].masks[0]),
  addedTaps('Double up',advanced[1].masks[0]),
  { name:'On 1 and 3', hint:'Tap 1 & and 3 &. Rest on 2 and 4.' },
  { name:'On 2 and 4', hint:'Rest on 1 and 3. Tap 2 & and 4 &.' },
  { name:'Around three', hint:'Tap just before and after 3.' },
  { name:'Around two', hint:'Tap just before and after 2.' },
  { name:'Pause on two', hint:'Tap 1 &. Wait for 3 & 4.' },
  { name:'Pause on three', hint:'Tap 1 & 2. Rest on 3, then tap & 4.' },
]

// The same data drives the drum demo, on-screen cells and tap judgments.
// Four bars for the first pass, eight for endurance. Each has a one-bar demo.
const moves=[
  {move:'Two-Step', motionKey:'two-step'},
  {move:'Roger Rabbit', motionKey:'roger-rabbit'},
  {move:'Running Man', motionKey:'running-man'},
  {move:'Twirl & Lock', motionKey:'twirl-and-lock'},
  {move:'Leo Walk', motionKey:'leo-walk'},
  {move:'Skeeter Rabbit → Scooby Doo', motionKey:'skeeter-to-scooby'},
] as const
const songs=[
  ...intro.map((t,i)=>({...t, ...phrases[i], masks:Array<string>(4).fill(phrases[i].mask)})),
  ...advanced.map((t,i)=>({...t, ...higherPhrases[i]})),
]
export const lessons=[1,2].flatMap(cycles=>songs.map((song,sourceIndex)=>{
  const masks=cycles===1?song.masks:[...song.masks,...song.masks]
  const beats=ROUND_BEATS*cycles
  if (masks.length!==beats/4 || !masks.every(mask=>mask===masks[0] && /^[01]{8}$/.test(mask) && mask.includes('1'))) {
    throw new Error('Invalid rhythm for '+song.title)
  }
  const offsets:number[]=[]
  const noteAtSlot=Array.from(masks.join(''),(bit,slot)=>bit==='1'?offsets.push(slot/2)-1:-1)
  const move=moves[Math.floor(((cycles-1)*songs.length+sourceIndex)/4)]
  const id=cycles===1?song.id:song.id+'-endurance'
  const mix = cycles===2 ? endurance[sourceIndex] : null
  const audio = mix ? {title:mix.title,bpm:mix.bpm,style:mix.style,audioId:String(mix.level)} : {audioId:song.id}
  return {...song,...move,...audio, id, sourceIndex, beats, masks, demoBars:1, demoOffsets:offsets.filter(t=>t<4), offsets, noteAtSlot}
}))
export function slotAt(lesson:typeof lessons[number], position:number) {
  const slot=Math.floor(position*2+1e-8)
  const bar=Math.floor(slot/8)
  return {bar,index:slot%8,target:lesson.noteAtSlot[slot]>=0}
}
export function chart(index:number):Round {
  if (!Number.isInteger(index) || !lessons[index]) throw new RangeError('Invalid lesson')
  const {bpm,offsets,beats} = lessons[index]
  return {...createChartRound(bpm,offsets,beats),levelId:index+1}
}

// Only a contiguous chain of passing timing scores can open a new level.
// Separate keys also prevent an older tab from overwriting other levels.
export const progressKey=(index:number)=>'beatfirst-studio-v2/lessons-1/'+lessons[index].id
const valid=(score:number)=>Number.isInteger(score) && score>=0 && score<=100
export const passed=(score:number,index=0)=>valid(score) && score>=target(index)
export function canEnter(bests:readonly number[], index:number) {
  if (!Number.isInteger(index) || index<0 || index>=lessons.length) return false
  for(let i=0;i<index;i++) if(!cleared(bests[i],i)) return false
  return true
}
export function nextLevel(bests:readonly number[]) {
  let index=0
  while(canEnter(bests,index+1)) index++
  return index
}
export function readBests(get:(key:string)=>string|null) {
  const bests:number[]=[]
  for(let i=0;canEnter(bests,i);i++) {
    const raw=get(progressKey(i))
    if (raw===null || !/^\d{1,3}$/.test(raw) || !valid(Number(raw))) break
    bests.push(Number(raw))
  }
  return bests
}
export function recordBest(bests:readonly number[],index:number,round:Round) {
  const expected=chart(index)
  if (!canEnter(bests,index) || round.levelId!==expected.levelId || round.durationMs!==expected.durationMs
    || round.notes.length!==expected.notes.length || round.notes.some((n,i)=>n.status==='pending'||n.atMs!==expected.notes[i].atMs))
    throw new Error('A complete round of the current lesson is required.')
  const updated=bests.slice()
  updated[index]=Math.max(bests[index]??0,summarize(round).score)
  return updated
}
