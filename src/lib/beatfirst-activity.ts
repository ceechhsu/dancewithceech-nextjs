import { identityFromSession } from '../components/beatfirst-preview/progress'
import { readBody } from './beatfirst-studio-service'
import { DASHBOARD_OWNER_EMAIL } from './owner-dashboard/access'
import charts from './beatfirst-studio-charts.json'

export type EventRow = {
  round_id:string; session_id:string; browser_id:string; user_id:string|null
  event:'start'|'end'|'signin'; level_id:number; active_ms:number; score:number|null
}
const uuid = (value:unknown):value is string => typeof value==='string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)

function parse(data:Record<string,unknown>, user_id:string|null):EventRow|null {
  const {id,browser,session,level,event,ms,score}=data
  if(Object.keys(data).length!==7 || !uuid(id) || !uuid(browser) || !uuid(session) ||
    typeof level!=='number' || !Number.isInteger(level) ||
    (event!=='start' && event!=='end' && event!=='signin') ||
    typeof ms!=='number' || !Number.isInteger(ms) || ms<0 ||
    (score!==null && (typeof score!=='number' || !Number.isInteger(score) || score<0 || score>100))) return null
  if(event!=='end' && (score!==null || ms!==0)) return null
  if(event==='signin') {
    if(level!==0 || !user_id) return null
  } else {
    const chart=charts[level-1]
    if(!chart || (!user_id && level>2)) return null
    const duration=Math.round(60000*chart.beats/chart.bpm)
    if(ms>duration || (score!==null && ms!==duration)) return null
  }
  return {round_id:id,session_id:session,browser_id:browser,level_id:level,user_id,active_ms:ms,event,score}
}

// Metrics are untrusted observations. Account saves use the separate tap replay service.
export async function activity(request:Request, session:()=>Promise<unknown>, insert:(row:EventRow)=>Promise<void>) {
  const reply=(status:number)=>new Response(null,{status,headers:{'Cache-Control':'private, no-store'}})
  if(request.headers.get('origin')!==new URL(request.url).origin) return reply(403)
  if(request.headers.get('content-type')?.split(';')[0]!=='application/json' ||
    Number(request.headers.get('content-length'))>1024) return reply(400)
  let body
  try { body=await readBody(request) } catch { return reply(400) }
  try {
    const auth=await session()
    const row=parse(body,identityFromSession(auth))
    if(!row) return reply(400)
    const email=(auth as {user?:{email?:string}}|null)?.user?.email?.trim().toLowerCase()
    const tests=[DASHBOARD_OWNER_EMAIL,...(process.env.BEATFIRST_TEST_EMAILS||'').split(',').map(s=>s.trim().toLowerCase())]
    if(!email || !tests.includes(email)) await insert(row)
    return reply(204)
  } catch { return reply(503) }
}
