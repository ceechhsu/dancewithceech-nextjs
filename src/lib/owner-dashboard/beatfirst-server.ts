import 'server-only'
import { requireOwner, ownerDatabase } from './server'
import { resolveStudioDatabaseConfig } from '../beatfirst-studio-store'
import { beatFirstStudioEnabled, isBeatFirstStaging } from '../beatfirst-engagement-config'
import { resolveDirectoryConfig } from './config'
import { buildActivity, type Observation } from './beatfirst-activity'
import { daysEnding, summarizeSaves, type Save } from './beatfirst'

async function allRows<T>(page: (offset: number) => PromiseLike<{data:T[]|null;count:number|null;error:unknown}>) {
  const rows: T[] = []
  let size: number | undefined
  do {
    const {data, count, error} = await page(rows.length)
    if (error || !data || count === null || (size !== undefined && size!==count) ||
        (!data.length && rows.length<count) || rows.length+data.length>count) throw Error('Incomplete snapshot')
    rows.push(...data)
    size = count
  } while (rows.length < size)
  return rows
}

export async function loadBeatFirstReport() {
  await requireOwner()
  if (!beatFirstStudioEnabled() || isBeatFirstStaging()) throw Error('Studio unavailable')
  const asOf = new Date().toISOString()
  // Read from before Pacific midnight even during daylight-saving transitions.
  const from = daysEnding(asOf,30)[0] + 'T00:00:00Z'
  const db = ownerDatabase(resolveStudioDatabaseConfig(process.env))
  const saves = await allRows<Save>(offset => db.from('beatfirst_studio_attempts')
    .select('user_id,level_id,score,saved_at',{count:'exact'}).gte('saved_at',from).lte('saved_at',asOf)
    .order('saved_at').order('user_id').order('attempt_id').range(offset,offset+999))
  let directory: Map<string,string> | null = null
  try {
    const accounts = ownerDatabase(resolveDirectoryConfig(process.env))
    const rows = await allRows<{user_id:string;email:string}>(offset => accounts.from('owner_account_directory')
      .select('user_id,email',{count:'exact'}).gt('expires_at',asOf).order('user_id').range(offset,offset+999))
    directory = new Map(rows.map(row => [row.user_id,row.email]))
  } catch { /* Suppress identities on directory failure. */ }
  const history=summarizeSaves(saves,directory,asOf,process.env.BEATFIRST_TEST_EMAILS?.split(','))
  try {
    const events=await allRows<Observation>(offset=>db.from('beatfirst_studio_activity')
      .select('round_id,session_id,browser_id,user_id,level_id,recorded_at,event,active_ms,score',{count:'exact'})
      .gte('recorded_at',daysEnding(asOf,60)[0]+'T00:00:00Z').lte('recorded_at',asOf)
      .order('recorded_at').order('round_id').order('event').range(offset,offset+999))
    return {...history,activity:buildActivity(events,directory,asOf)}
  } catch { return {...history,activity:null} }
}
