// Launch immediately with this release. Both clients and saves use server time.
export const launch = '2026-12-19T22:07:00.000Z'
export const end = new Date(Date.parse(launch)+14*86400000).toISOString()
export function phaseAt(iso:string):'setup'|'trial'|'complete' {
  return iso < launch ? 'setup' : iso < end ? 'trial' : 'complete'
}
export function required(levelId:number, trial:boolean) {
  return trial ? ([80,85,90][levelId-1] ?? 95) : 95
}
