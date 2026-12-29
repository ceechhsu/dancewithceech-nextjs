// Keep the pattern order in sync with the shipped city client (tested in district-check).
export const patterns = [
  ['11001010','10110010','10101100','10101001','10011010','10100110','11001001','10011001'],
  ['11011010','10110110','11010101','10101101','10011011','11001101','10110101','11010011']
]

type Round = { seed: number, round_bars: number, expires: string }

// The database sets a fresh three-minute expiry at acceptance and on every next turn.
// Only use the server's seed, turn, length and clock. The client supplies tap times in beats.
export function battleScore(round: Round, taps: unknown, now = Date.now(), bpms?: readonly number[]): number | null {
  const {seed, round_bars: bars} = round
  if (!Number.isInteger(seed) || seed < 0 || ![4,8].includes(bars) || !Array.isArray(taps)) return null
  const remaining = Date.parse(round.expires) - now
  // Use the packaged recording's clock on both devices, including rematches.
  // Only the synthesized fallback still draws its tempo from the low seed digits.
  const bpm=bpms?.length ? bpms[Math.floor(seed/(23*2*8))%bpms.length] : 90+seed%23
  if (!Number.isFinite(bpm) || bpm <= 0) return null
  const duration = (8 + bars * 4) * 60000 / bpm
  if (!Number.isFinite(remaining) || remaining <= 0 || remaining > 180000 - duration) return null
  const pattern = patterns[Math.floor(seed/23)%2][Math.floor(seed/46)%8]
  return tapScore(pattern,bars,taps)
}

// Fallback loop tempos and note masks. Recorded tracks supply their own BPM.
export const studioCharts: [number,string][] = [
  [92, "10101010"],
  [100, "10101110"],
  [108, "11101010"],
  [116, "10111010"],
  [118, "10101011"],
  [120, "11101110"],
  [110, "11001100"],
  [110, "00110011"],
  [112, "10110110"],
  [112, "11011010"],
  [114, "11001110"],
  [114, "11100110"],
  [92, "10101010"],
  [116, "10101110"],
  [110, "11101010"],
  [114, "10111010"],
  [100, "10101011"],
  [112, "11101110"],
  [108, "11001100"],
  [120, "00110011"],
  [110, "10110110"],
  [118, "11011010"],
  [112, "11001110"],
  [114, "11100110"]
]
// Keep the original song catalog separate. The new studios reuse its eight-bar
// cuts, and changing the catalog length would alter seeded multiplayer songs.
const handCharts=[
  {counts:'LRLR',track:13},{counts:'LRLB',track:17},{counts:'LLBB',track:21},{counts:'RRBB',track:18},
  {counts:'L-LRL-B-',track:19},{counts:'R-RLR-B-',track:15},{counts:'L-LRL-BR',track:11},{counts:'R-RLR-BL',track:24},
  {counts:'LRLRL-BR',track:1},{counts:'RLRLR-BL',track:3},{counts:'LRLRLRBR',track:10},{counts:'RLRLRLBL',track:9}
]
export function handChart(level:number,extendedStudios:boolean) {
  return extendedStudios&&Number.isInteger(level)?handCharts[level-studioCharts.length]:undefined
}

// The client records only accepted notes and extra taps on rests, in beats.
// Rejudge each lane independently. A chord contributes two notes to the
// score but occupies one time slot in the daily-mission record.
export function handPerformance(counts:string,taps:unknown) {
  if(!taps||typeof taps!=='object'||Array.isArray(taps)||Object.keys(taps).length!==2)return null
  const steps=counts.length/4
  let total=0,possible=0
  const hits=new Set<number>()
  for(const side of ['L','R']){
    const lane=(taps as Record<string,unknown>)[side]
    if(!Array.isArray(lane)||lane.length>counts.length*8)return null
    const targets=[...counts.repeat(8)].flatMap((mark,i)=>mark===side||mark==='B'?[i/steps]:[])
    possible+=targets.length
    const used=new Set<number>()
    let previous=-1
    for(const tap of lane){
      if(typeof tap!=='number'||!Number.isFinite(tap)||tap<previous)return null
      previous=tap
      const nearest=targets.reduce((a,b)=>Math.abs(b-tap)<Math.abs(a-tap)?b:a)
      const error=Math.abs(Math.round((tap-nearest)*1e9)/1e9)
      if(error<=.4&&!used.has(nearest)){
        used.add(nearest)
        hits.add(nearest)
        total+=error<.1?100:Math.round(100-error*205)
        continue
      }
      const rest=Math.round(tap*steps)/steps
      if(rest<0||rest>=32||Math.abs(tap-rest)>.4000000005||targets.includes(rest)||used.has(rest))return null
      used.add(rest)
      possible++
    }
  }
  return {score:Math.round(total/possible),hits:[...hits].sort((a,b)=>a-b)}
}

export function studioScore(level:number,taps:unknown,extendedStudios=false) {
  const chart=handChart(level,extendedStudios)
  if(chart)return handPerformance(chart.counts,taps)?.score??null
  if(!Number.isInteger(level)||!studioCharts[level]||!Array.isArray(taps))return null
  return tapScore(studioCharts[level][1],level<12?4:8,taps)
}

export function tapScore(pattern:string,bars:number,taps:unknown[]){
  const targets = [...pattern.repeat(bars)].flatMap((bit,i) => bit === '1' ? [i/2] : [])
  if (taps.length > targets.length) return null
  let previous = -1, total = 0
  for (const tap of taps) {
    if (typeof tap !== 'number' || !Number.isFinite(tap)) return null
    const index = targets.reduce((best,t,i) => Math.abs(t-tap)<Math.abs(targets[best]-tap) ? i : best, 0)
    const error = Math.abs(Math.round((tap-targets[index])*1e9)/1e9)
    if (index <= previous || error > .4) return null
    previous = index
    total += error < .1 ? 100 : Math.round(100-error*205)
  }
  return Math.round(total/targets.length)
}
