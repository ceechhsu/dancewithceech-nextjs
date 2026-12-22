// Guest access follows the trial calendar independently of the passing scores.
export const launch = '2026-12-19T22:07:00.000Z'
export const end = new Date(Date.parse(launch)+14*86400000).toISOString()
export function phaseAt(iso:string):'setup'|'trial'|'complete' {
  return iso < launch ? 'setup' : iso < end ? 'trial' : 'complete'
}
const marks = [70, 75, 80, 80, 85, 85, 90, 90]
export function required(levelId:number) {
  return marks[levelId-1] ?? 95
}

// Only historical reporting needs the former rules. Existing bests qualify
// for the new, lower targets without having to play the levels again.
export const scoringChange = '2026-12-22T04:00:00.000Z'
export function requiredAt(levelId:number, iso:string) {
  if (iso >= scoringChange) return required(levelId)
  return phaseAt(iso)==='trial' ? ([80,85,90][levelId-1] ?? 95) : 95
}
