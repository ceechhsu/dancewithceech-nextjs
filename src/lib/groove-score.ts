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
export function studioScore(level:number,taps:unknown) {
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
