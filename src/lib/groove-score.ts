// Keep the pattern order in sync with the shipped city client (tested in district-check).
const patterns = [
  ['11001010','10110010','10101100','10101001','10011010','10100110','11001001','10011001'],
  ['11011010','10110110','11010101','10101101','10011011','11001101','10110101','11010011']
]

type Round = { seed: number, round_bars: number, expires: string }

// The database sets a fresh three-minute expiry at acceptance and on every next turn.
// Only use the server's seed, turn, length and clock. The client supplies tap times in beats.
export function battleScore(round: Round, taps: unknown, now = Date.now()): number | null {
  const {seed, round_bars: bars} = round
  if (!Number.isInteger(seed) || seed < 0 || ![4,8].includes(bars) || !Array.isArray(taps)) return null
  const remaining = Date.parse(round.expires) - now
  const duration = (8 + bars * 4) * 60000 / (90 + seed % 23)
  if (!Number.isFinite(remaining) || remaining <= 0 || remaining > 180000 - duration) return null
  const pattern = patterns[Math.floor(seed/23)%2][Math.floor(seed/46)%8]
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
