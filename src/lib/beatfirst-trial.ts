// Full Pacific calendar days (PST throughout). Server time controls access.
export const baseline = '2026-12-20T08:00:00.000Z'
export const launch = '2026-12-27T08:00:00.000Z'
export const end = '2027-01-10T08:00:00.000Z'
export function phaseAt(iso:string):'setup'|'baseline'|'trial'|'complete' {
  return iso < baseline ? 'setup' : iso < launch ? 'baseline' : iso < end ? 'trial' : 'complete'
}
export function required(levelId:number, trial:boolean) {
  return trial ? ([80,85,90][levelId-1] ?? 95) : 95
}
