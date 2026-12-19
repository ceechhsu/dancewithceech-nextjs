import { required, phaseAt } from '../beatfirst-trial'
import charts from '../beatfirst-studio-charts.json'
import { DASHBOARD_OWNER_EMAIL } from './access'

const pacific = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles' })
export const dayOf = (date: string) => pacific.format(new Date(date))
export function daysEnding(end: string, count: number) {
  const last = Date.parse(dayOf(end) + 'T12:00:00Z')
  return Array.from({length: count}, (_, i) => new Date(last - (count - i - 1) * 86400000).toISOString().slice(0, 10))
}
export type Save = { user_id: string; level_id: number; score: number; saved_at: string }
type Bucket = { passed:boolean; day: string; level: number; count: number; total: number; best: number; last: string; latest: number }
export type Player = { label: string; owner: boolean; buckets: Bucket[] }
export type Snapshot = { asOf: string; players: Player[]; directoryAvailable: boolean }

// Only the owner page receives player labels and daily aggregates. No Google IDs or tap logs.
export function summarizeSaves(saves: Save[], directory: Map<string, string> | null, asOf: string, excluded: string[] = []): Snapshot {
  const own = new Set([DASHBOARD_OWNER_EMAIL, ...excluded.map(s => s.trim().toLowerCase()).filter(Boolean)])
  const players = new Map<string, Player>()
  const bins = new Map<string, Bucket>()
  let unknown = 0
  for (const row of saves) {
    const {user_id: id, level_id: level, score, saved_at: last} = row
    if (!id || !Number.isInteger(level) || !charts[level-1] || !Number.isInteger(score) || score<0 || score>100 || !Number.isFinite(Date.parse(last))) throw Error('Invalid saved round')
    const day = dayOf(last)
    const key = [id, day, level].join('/')
    if (!players.has(id)) {
      const email = directory?.get(id)?.trim().toLowerCase()
      players.set(id, {label: email || 'Unmatched account ' + (++unknown), owner: !!email && own.has(email), buckets: []})
    }
    let bin = bins.get(key)
    if (!bin) {
      bin = {passed:false,day, level, count:0, total:0, best:0, last, latest:score}
      bins.set(key, bin)
      players.get(id)!.buckets.push(bin)
    }
    bin.passed ||= score>=required(level,phaseAt(new Date(last).toISOString())==='trial')
    bin.count++
    bin.total += score
    bin.best = Math.max(bin.best, score)
    if (Date.parse(last) > Date.parse(bin.last)) { bin.last = last; bin.latest = score }
  }
  return {asOf, players: [...players.values()], directoryAvailable: directory !== null}
}
export function report(data: Snapshot, days: number, includeOwner: boolean) {
  const daily = new Map(daysEnding(data.asOf, days).map(day => [day, 0]))
  const levels = charts.map((_, i) => ({level:i+1, count:0, total:0, players:0, passed:0}))
  let rounds = 0, duration = 0, score = 0
  const people = []
  for (const person of data.players) {
    if (person.owner && !includeOwner) continue
    const active = new Set<string>()
    const byLevel = new Map<number, Bucket>()
    let count=0, total=0, best=0, seconds=0, highest=0
    let recent: Bucket | undefined
    for (const b of person.buckets) {
      if (!daily.has(b.day)) continue
      active.add(b.day)
      daily.set(b.day, daily.get(b.day)! + b.count)
      const chart = charts[b.level-1]
      seconds += b.count * chart.beats * 60 / chart.bpm
      count += b.count
      total += b.total
      highest = Math.max(highest, b.level)
      best = Math.max(best, b.best)
      if (!recent || Date.parse(b.last)>Date.parse(recent.last)) recent = b
      const prev = byLevel.get(b.level)
      if (!prev) byLevel.set(b.level, {...b})
      else {
        prev.passed ||= b.passed
        prev.count += b.count
        prev.total += b.total
        prev.best = Math.max(prev.best,b.best)
        if (Date.parse(b.last)>Date.parse(prev.last)) { prev.last=b.last; prev.latest=b.latest }
      }
    }
    if (!recent) continue
    for (const b of byLevel.values()) {
      const level = levels[b.level-1]
      level.count += b.count
      level.total += b.total
      level.players++
      if (b.passed) level.passed++
    }
    rounds+=count
    duration+=seconds
    score+=total
    people.push({label:person.label, owner:person.owner, count, active:active.size, best, highest, recent, seconds,
      avg:total/count, levels:[...byLevel.values()].sort((a,b)=>a.level-b.level)})
  }
  people.sort((a,b)=>Date.parse(b.recent.last)-Date.parse(a.recent.last))
  return {people, daily:[...daily], levels, rounds, duration, average:rounds?score/rounds:null}
}
