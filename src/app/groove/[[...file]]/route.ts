import {login} from '@/lib/groove-login'
import {auth} from '@/auth'
import {ownerAccess} from '@/lib/owner-dashboard/access'
import {beatFirstStagingDatabase,isBeatFirstStaging,productionDatabaseHost,beatFirstStudioEnabled} from '@/lib/beatfirst-engagement-config'
import {battleScore} from '@/lib/groove-score'
import {resolveStudioDatabaseConfig,studioClient} from '@/lib/beatfirst-studio-store'
import {empty,valid} from '@/lib/district'
import {createHash} from 'node:crypto'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
export const dynamic='force-dynamic'
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}
const error=(status:number)=>new Response(null,{status,headers})
type Context={params:Promise<{file?:string[]}>}
async function handle(req:Request,ctx:Context){
 const preview=process.env.VERCEL_ENV==='preview'&&isBeatFirstStaging()
 const beta=process.env.VERCEL_ENV==='production'&&process.env.GROOVE_BETA_ENABLED==='1'&&beatFirstStudioEnabled()
 if(!preview&&!beta)return error(404)
 const file=(await ctx.params).file?.join('/')||'index.html'
 const config=beta?resolveStudioDatabaseConfig(process.env):beatFirstStagingDatabase()
 if(!config||new URL(config.url).origin!=='https://'+(beta?productionDatabaseHost:'rpqzxwqylxoewhckcknp.supabase.co'))return error(503)
 const table=()=>studioClient().from('groove_preview_saves')
 if(file==='ready'){
 const check=await table().select('revision',{head:true}).limit(1)
 if(check.error)return error(check.status===401?401:502)
 const active=await studioClient().from('groove_active').select('touched',{head:true}).limit(1)
 if(active.error)return error(502)
 for(const name of ['three.js','city.js','index.html'])if(!(await readFile(path.join(process.cwd(),'district',name))).length)return error(500)
 return error(check.error?502:204)
 }
 const session=await auth()
 const access=ownerAccess(session)
 if(access===401&&file==='index.html')return new Response(beta?login.replaceAll('PRIVATE PREVIEW','BETA').replaceAll('Private preview','Beta').replace('approved Google','Google'):login,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
 const user=session?.user as {googleSub?:string,googleEmailVerified?:boolean,email?:string}|undefined
 const invited=new Set(['2264e1ab0477489a4bb9bddcb9e9714b3ebe1abd7cf39e94cb990938dfb39df2', 'c8768b6a9bf27f910b7e45bb0beafa2a6085ce61ac1172f1532dfcb13abc00b0', 'b1acc12b19df25ef18da5d75ff073c41992cc24b149dad47f3de7c8ce610f0b3'])
 const verified=user?.googleEmailVerified===true&&typeof user.googleSub==='string'&&/^[a-zA-Z0-9_-]{1,255}$/.test(user.googleSub)&&!!user.email?.trim()
 const allowed=beta||invited.has(createHash('sha256').update(user?.email?.trim().toLowerCase()||'').digest('hex'))
 if(access!==200&&!(verified&&allowed))return error(access)
 const id=createHash('sha256').update('groove:'+user!.googleSub).digest('hex')
 const tabHeader=req.headers.get('x-groove-tab')||''
 const token=createHash('sha256').update(id+tabHeader).digest('hex')
 async function device(op:string,args:Record<string,unknown>){
  if(!/^[a-f0-9-]{36}$/.test(tabHeader))return error(423)
  const {data,error:e}=await studioClient().rpc('groove_device',{who:id,device:token,op,args})
  if(e)return error(e.message==='unavailable'?409:503)
  if(data?.paused)return error(423)
  if(data?.stale)return error(409)
  return Response.json(data,{headers})
 }
 if(file==='device'){
  if(req.method!=='POST'||req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
  const {action,ownerKey}=await req.json()
  if(ownerKey!==id||!['open','switch','release'].includes(action))return error(400)
  return device(action,{})
 }
 if(file==='name'){
 if(req.method!=='POST'||req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
 const {action,wanted,ownerKey}=await req.json()
 if(ownerKey!==id||!['check','save','init'].includes(action)||typeof wanted!=='string'||wanted.length>20)return error(400)
 return device('name',{action,wanted})
 }
 if(file==='meet'){
 if(req.method!=='POST'||req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
 const body=await req.text()
 if(body.length>4096)return error(413)
 const {tab,area,x,z,yaw,cmd,target='',match_id=null,taps,series=1,bars=4,attempt=1,ownerKey}=JSON.parse(body)
 let pts:number|null=null
 if(cmd&&(![4,8].includes(bars)||![1,3,5].includes(series)||!Number.isSafeInteger(attempt)||attempt<1||ownerKey!==id||!['poll','wave','reply','dismiss','invite','accept','cancel','score'].includes(cmd)||typeof target!=='string'||target.length>16||(cmd==='score'&&(!Array.isArray(taps)||typeof match_id!=='string'||!/^[a-f0-9-]{36}$/.test(match_id)))))return error(400)
 if(typeof tab!=='string'||!/^[a-f0-9-]{36}$/.test(tab)||!['city','club','leave'].includes(area)||![x,z,yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<100))return error(400)
 if(tab!==tabHeader||!cmd)return error(423)
 if(cmd==='score'){
   const {data:round,error:failure}=await studioClient().from('groove_duels')
     .select('a,b,seed,round_bars,expires').eq('id',match_id).eq('phase','play').eq('turn_no',attempt).maybeSingle()
   if(failure)return error(503)
   if(!round||(round.a!==token&&round.b!==token))return error(409)
   pts=battleScore(round,taps)
   if(pts===null)return error(400)
 }
 return device('meet',{zone:area,px:x,pz:z,angle:yaw,cmd,target,match_id,pts,series,attempt,bars})
 }
 if(file!=='save'){
 if(req.method!=='GET'||! /^(index\.html|city\.js|three\.js|three-license\.txt|music\/[\w-]+\.mp3)$/.test(file))return error(404)
 const data=await readFile(path.join(process.cwd(),'district',file)).catch(()=>null)
 if(!data)return error(404)
 const type=file.endsWith('.mp3')?'audio/mpeg':file.endsWith('.js')?'text/javascript':file.endsWith('.txt')?'text/plain':'text/html'
 if(beta&&file==='city.js')return new Response(data.toString('utf8').replaceAll('PRIVATE PREVIEW','BETA').replaceAll('Private preview','Beta'),{headers:{...headers,'Content-Type':type}})
 return new Response(new Uint8Array(data),{headers:{...headers,'Content-Type':type}})
 }
 if(req.method==='GET'){
 const {data,error:e}=await table().select('revision,state').eq('player_id',id).maybeSingle()
 return e?error(503):Response.json({...(data??{revision:0,state:empty}),email:user!.email,ownerKey:id},{headers})
 }
 if(req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
 const raw=await req.text()
 if(raw.length>4096)return error(413)
 const {revision,state,ownerKey}=JSON.parse(raw)||{}
 if(ownerKey!==id)return error(409)
 if(!Number.isSafeInteger(revision)||revision<0||!valid(state))return error(400)
 return device('save',{revision,state})
}
export const GET=(req:Request,ctx:Context)=>handle(req,ctx).catch(()=>error(503))
export const POST=GET
