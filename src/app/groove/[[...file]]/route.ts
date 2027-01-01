import {openCheckout,storeStatus} from '@/lib/groove-store'
import {activityGeography} from '@/lib/groove-geolocation'
import {guestLogin} from '@/lib/groove-login'
import {auth} from '@/auth'
import {ownerAccess} from '@/lib/owner-dashboard/access'
import {beatFirstStagingDatabase,isBeatFirstStaging,productionDatabaseHost,beatFirstStudioEnabled} from '@/lib/beatfirst-engagement-config'
import {careerRequest,handRecording} from '@/lib/groove-career'
import {battleScore,handChart,studioScore,studioCharts} from '@/lib/groove-score'
import {resolveStudioDatabaseConfig,studioClient} from '@/lib/beatfirst-studio-store'
import {empty,valid,purchaseTotal} from '@/lib/district'
import {createHash,randomUUID} from 'node:crypto'
import {readFile,stat} from 'node:fs/promises'
import path from 'node:path'
export const dynamic='force-dynamic'
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'}
const error=(status:number)=>new Response(null,{status,headers})
type Context={params:Promise<{file?:string[]}>}
function publicLabels(source:string){
 return source.replaceAll('PRIVATE PREVIEW','BETA').replaceAll('Private preview','Beta').replace('approved Google','Google')
}
// Production beta and the isolated homepage preview use the same gift flow.
const welcomeActive=(beta:boolean)=>beta||process.env.GROOVE_HOME_PREVIEW==='1'
const tabPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const compressedMeshes=new Set(['deal.bin','ensemble.bin','sprague.bin','town.bin','derby.bin','tophat.bin','tinsley.bin'])
// Only the approved cuts can be served. A checkout without the full set
// uses the original loops and generated beats for both sides of a battle.
const studioSlugs=Array.from({length:24},(_,i)=>'instrumental-native-'+String(i+1).padStart(2,'0'))
const battleSlugs=[...studioSlugs.slice(0,12).map(slug=>slug+'-8'),'instrumental-bye-bye-bye','instrumental-swish-swish-snl']
const musicFiles=new Set([...studioSlugs,...battleSlugs].map(slug=>'music/'+slug+'.mp3'))
let packagedCuts: Promise<{json:string,bpms:number[]} | null> | undefined
function sharedPlaylist(beta:boolean) {
 if (beta ? process.env.GROOVE_STUDIO_INSTRUMENTALS==='0' : process.env.GROOVE_INSTRUMENTALS_PREVIEW!=='1') return null
 return packagedCuts ??= (async()=>{
  const dir=path.join(process.cwd(),'district')
  const cuts=JSON.parse(await readFile(path.join(dir,'studio-cuts.json'),'utf8'))
  if(!Array.isArray(cuts)||cuts.length!==studioSlugs.length||
     !cuts.every(({slug,level,bpm,bars},i)=>level===i+1&&slug===studioSlugs[i]&&Number.isFinite(bpm)&&bpm>0&&bars===(i<12?4:8)))return null
  const sizes=await Promise.all(Array.from(musicFiles,file=>stat(path.join(dir,file))))
  if(sizes.some(s=>!s.isFile()||!s.size))return null
  return {bpms:cuts.map(c=>c.bpm),json:JSON.stringify(cuts).replaceAll('<','\\u003c')}
 })().catch(()=>null)
}

// Additional studio recordings are keyed by level. One missing file should
// only revert that lesson, never disable the shared music pack.
type HandCut={level:number,studio:string,artist:string,title:string,bpm:number,bars:number,slug:string,cue:number,first:number}
// Both environments accept earned progress even if music is temporarily disabled.
const extendedStudios=true
const handPacks=[
 {key:'toprock',name:'Top Rock',firstLevel:25},
 {key:'tutting',name:'Tutting',firstLevel:29},
 {key:'partymachine',name:'Party Machine',firstLevel:33}
]
let packagedHandCuts:Promise<HandCut[]>|undefined
async function readHandCuts({key,name,firstLevel}:typeof handPacks[number]):Promise<HandCut[]>{
 const dir=path.join(process.cwd(),'district')
 const rows=JSON.parse(await readFile(path.join(dir,key+'-cuts.json'),'utf8'))
 if(!Array.isArray(rows)||!rows.length||rows.length>4||new Set(rows.map(r=>r?.level)).size!==rows.length)return []
 const cuts:HandCut[]=[]
 for(const row of rows){
  if(!row)continue
  const {level,studio,artist,title,bpm,bars,slug,cue,first}=row
  if(!Number.isInteger(level)||level<firstLevel||level>=firstLevel+4||studio!==name||bars!==8||
     slug!=='instrumental-'+key+'-'+level||!Number.isFinite(bpm)||bpm<50||bpm>220||
     typeof artist!=='string'||!artist.trim()||typeof title!=='string'||!title.trim()||
     !Number.isFinite(cue)||cue<0||!Number.isFinite(first)||Math.abs(first-cue-240/bpm)>.00002)continue
  const file=await stat(path.join(dir,'music',slug+'.mp3')).catch(()=>null)
  if(file?.isFile()&&file.size)cuts.push({level,studio,artist,title,bpm,bars,slug,cue,first})
 }
 return cuts
}
async function studioPlaylist(beta:boolean){
 const shared=await sharedPlaylist(beta)
 if(!shared)return null
 const handCuts=await (packagedHandCuts??=Promise.all(
  handPacks.map(pack=>readHandCuts(pack).catch(()=>[]))
 ).then(packs=>packs.flat()))
 return {...shared,handCuts}
}
async function asset(file:string,req:Request,beta:boolean,guest=false){
 const listening=!beta&&guest&&file==='listen'&&process.env.GROOVE_INSTRUMENTALS_PREVIEW==='1'
 if(listening)file='studio-listen.html'
 const practiceMove=(file==='toprock.bin'||file==='tutting.bin'||file==='partymachine.bin')
 const hands=practiceMove||(file==='hands.js'||file==='hands.css')
 const wideTown=(file==='town-wide.bin'||file==='streets-wide.webp')
 if(/^music\/instrumental-/i.test(file)){
  const cuts=await studioPlaylist(beta)
  if(!cuts||(!musicFiles.has(file)&&!cuts.handCuts.some(c=>file==='music/'+c.slug+'.mp3')))return error(404)
 }
 if(req.method==='GET'&&/^hall-preview\/(lockers\.webp|(?:rock-steady-crew|electric-boogaloos|elite-force-crew)\.jpg)$/.test(file)){
  const photo=await readFile(path.join(process.cwd(),'district',file)).catch(()=>null)
  return photo?new Response(new Uint8Array(photo),{headers:{...headers,'Content-Type':file.endsWith('.webp')?'image/webp':'image/jpeg'}}):error(404)
 }
 if(req.method!=='GET'||(!listening&&!hands&&!wideTown&&!compressedMeshes.has(file)&&! /^(index\.html|city\.js|activity\.js|victory\.(?:js|css)|theater(?:-scene\.js|\.js|\.css)|career\.js|career\.css|spotlight(?:-scene|-audio)?\.js|spotlight\.css|(?:streets|facades)\.webp|three\.js|three-license\.txt|music\/[\w-]+\.mp3)$/.test(file)))return error(404)
 const data=await readFile(path.join(process.cwd(),'district',file)).catch(()=>null)
 if(!data)return error(404)
 if(file.endsWith('.webp'))return new Response(new Uint8Array(data),{headers:{...headers,'Content-Type':'image/webp'}})
 if(practiceMove||wideTown||compressedMeshes.has(file))return new Response(new Uint8Array(data),{headers:{...headers,'Content-Type':'application/octet-stream','Content-Encoding':'gzip'}})
 const type=file.endsWith('.css')?'text/css':file.endsWith('.mp3')?'audio/mpeg':file.endsWith('.js')?'text/javascript':file.endsWith('.txt')?'text/plain':'text/html'
 if(file==='index.html'||file==='city.js'||listening){
  let source=data.toString('utf8')
  if(file==='index.html')source=source.replace('<meta charset',(beta?'':'<meta name="groove-test-shop">')+'<link rel="stylesheet" href="/groove/guest/hands.css"><meta charset')
  if(welcomeActive(beta)&&file==='index.html')source=source.replace('<meta charset','<meta name="groove-welcome"><meta name="groove-tour"><meta charset')
  if(file==='index.html'||listening){
   const cuts=await studioPlaylist(beta)
   if(listening&&!cuts)return error(404)
   if(cuts){
    const extra=!listening&&cuts.handCuts.length?
     '<script type="application/json" id="handCuts">'+JSON.stringify(cuts.handCuts).replaceAll('<','\\u003c')+'</script>':''
    source=source.replace('<body>',()=>'<body><script type="application/json" id="studioCuts">'+cuts.json+'</script>'+extra)
   }
  }
  if(guest)source=source.replaceAll('/groove/music/','/groove/guest/music/').replace('/groove/city.js','/groove/guest/city.js')
  return new Response(beta?publicLabels(source):source,{headers:{...headers,'Content-Type':type}})
 }
 return new Response(new Uint8Array(data),{headers:{...headers,'Content-Type':type}})
 }
async function handle(req:Request,ctx:Context){
 const preview=process.env.VERCEL_ENV==='preview'&&isBeatFirstStaging()
 const beta=process.env.VERCEL_ENV==='production'&&process.env.GROOVE_BETA_ENABLED==='1'&&beatFirstStudioEnabled()
 if(!preview&&!beta)return error(404)
 const file=(await ctx.params).file?.join('/')||'index.html'
 const welcomeEnabled=welcomeActive(beta)
 const welcomeRequest=welcomeEnabled&&(file==='welcome'||file==='guest/welcome')&&req.method==='POST'
 const receipt=req.headers.get('cookie')?.match(/(?:^|;\s*)__Host-groove-intro=([a-f0-9-]{36})(?:;|$)/)?.[1]
 const hashReceipt=(value:string)=>createHash('sha256').update('welcome:'+value).digest('hex')
 const ticket=receipt?hashReceipt(receipt):null
 const gift=(file==='guest/gifts'||file==='gifts')&&req.method==='POST'
 const crewVisitsEnabled=false
 const legends=crewVisitsEnabled&&preview&&(file==='guest/legends'||file==='legends')&&req.method==='POST'
 const tracking=(file==='activity'||file==='guest/activity')&&req.method==='POST'
 const career=(file==='career'||file==='guest/career')&&req.method==='POST'
 const ranking=(file==='ranking'||file==='guest/ranking')&&req.method==='POST'
 const spotlight=(file==='spotlight'||file==='guest/spotlight')&&req.method==='POST'
 const guestMeet=(spotlight&&file==='guest/spotlight')||(career&&file==='guest/career')||(ranking&&file==='guest/ranking')||(tracking&&file==='guest/activity')||(legends&&file==='guest/legends')||(file==='guest/meet'&&req.method==='POST')||(gift&&file==='guest/gifts')
 if(!guestMeet&&!welcomeRequest&&(file==='guest'||file.startsWith('guest/')))return asset(file.slice(6)||'index.html',req,beta,true)
 const config=beta?resolveStudioDatabaseConfig(process.env):beatFirstStagingDatabase()
 if(!config||new URL(config.url).origin!=='https://'+(beta?productionDatabaseHost:'rpqzxwqylxoewhckcknp.supabase.co'))return error(503)
 const table=()=>studioClient().from('groove_preview_saves')
 if(file==='ready'){
 const check=await table().select('revision',{head:true}).limit(1)
 if(check.error)return error(check.status===401?401:502)
 const active=await studioClient().from('groove_active').select('touched',{head:true}).limit(1)
 if(active.error)return error(502)
 const guests=await studioClient().from('groove_guests').select('touched',{head:true}).limit(1)
 if(guests.error)return error(502)
 const [boards,runs,lastBoard,careerCheck,showCheck]=await Promise.all([
  studioClient().from('groove_studio_top').select('score',{head:true}).limit(1),
  studioClient().from('groove_studio_runs').select('started',{head:true}).limit(1),
  studioClient().rpc('groove_studio_board',{who:null,device:null,op:'read',lvl:35,ticket:null,points:null,duration_ms:null}),
  studioClient().rpc('groove_career',{who:'guest:'+'0'.repeat(64),device:'',op:'balance',payload:{}}),
  studioClient().from('groove_stage_clock').select('slot',{head:true}).limit(1)
 ])
 if(showCheck.error||boards.error||runs.error||lastBoard.error||!Array.isArray(lastBoard.data)||careerCheck.error||!careerCheck.data)return error(502)
 const gifts=await studioClient().from('groove_gifts').select('slot',{head:true}).limit(1)
 if(gifts.error)return error(502)
 if(welcomeEnabled){
  const [prizes,visitors]=await Promise.all([
   studioClient().from('groove_welcome_gifts').select('prize',{head:true}).limit(1),
   studioClient().from('groove_welcome_visitors').select('touched',{head:true}).limit(1)
  ])
  if(prizes.error||visitors.error)return error(502)
 }
 for(const name of ['three.js','city.js','theater.js','theater.css','theater-scene.js','victory.js','victory.css','music/victory-tally.mp3','music/victory-jackpot.mp3','music/victory-roar.mp3','music/victory-coin.mp3','career.js','career.css','spotlight.js','spotlight-scene.js','spotlight-audio.js','spotlight.css','index.html',...compressedMeshes,'streets.webp','facades.webp','town-wide.bin','streets-wide.webp','hands.js','hands.css','toprock.bin','tutting.bin','partymachine.bin'])if(!(await readFile(path.join(process.cwd(),'district',name))).length)return error(500)
 const cuts=await studioPlaylist(beta)
 if(cuts&&cuts.handCuts.length!==handPacks.length*4)return error(503)
 return error(204)
 }
 const session=guestMeet||file==='guest/welcome'?null:await auth()
 const access=ownerAccess(session)
 if(file==='index.html'&&(access===401||new URL(req.url).searchParams.get('switch')==='1'))return new Response(beta?publicLabels(guestLogin):guestLogin,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}})
 const user=session?.user as {googleSub?:string,googleEmailVerified?:boolean,email?:string}|undefined
 const invited=new Set(['2264e1ab0477489a4bb9bddcb9e9714b3ebe1abd7cf39e94cb990938dfb39df2', 'c8768b6a9bf27f910b7e45bb0beafa2a6085ce61ac1172f1532dfcb13abc00b0', 'b1acc12b19df25ef18da5d75ff073c41992cc24b149dad47f3de7c8ce610f0b3'])
 const verified=user?.googleEmailVerified===true&&typeof user.googleSub==='string'&&/^[a-zA-Z0-9_-]{1,255}$/.test(user.googleSub)&&!!user.email?.trim()
 const allowed=beta||invited.has(createHash('sha256').update(user?.email?.trim().toLowerCase()||'').digest('hex'))
 if(welcomeRequest){
  if(req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
  const raw=await req.text()
  if(raw.length>300)return error(413)
  const {action,ownerKey}=JSON.parse(raw)||{}
  if(!['status','open','wear','hide','claim'].includes(action))return error(400)
  const signed=file==='welcome'&&(access===200||(verified&&allowed))
  const who=signed?createHash('sha256').update('groove:'+user!.googleSub).digest('hex'):null
  const tab=req.headers.get('x-groove-tab')||''
  if(action==='claim'&&!who)return error(403)
  if((ownerKey!==undefined||who&&['wear','hide'].includes(action))&&ownerKey!==who)return error(409)
  if(file==='guest/welcome'&&!ticket&&action==='status')return Response.json({signed:false},{headers})
  // Direct guest links skip the homepage receipt. Keep the initial draw idempotent
  // for a retry from this same tab, even if the first response never arrived.
  const tourDraw=welcomeEnabled&&file==='guest/welcome'&&action==='open'&&tabPattern.test(tab)
  if(!ticket&&!who&&action!=='status'&&!tourDraw)return error(428)
  const fresh=!receipt&&!who?(tourDraw?hashReceipt('tour:'+tab).slice(0,36):randomUUID()):null
  const responseHeaders=fresh?{...headers,'Set-Cookie':'__Host-groove-intro='+fresh+'; Secure; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000'}:headers
  const ownTicket=hashReceipt('account:'+who)
  const key=ticket||(fresh?hashReceipt(fresh):ownTicket)
  const device=who&&tab?createHash('sha256').update(who+tab).digest('hex'):null
  if(fresh&&action==='status'){
   return Response.json({signed:false},{headers:responseHeaders})
  }
  const operation=(ticket:string)=>studioClient().rpc('groove_welcome',{ticket,who,action,device})
  let result=await operation(key)
  if(result.data?.used&&who&&action==='open')result=await operation(ownTicket)
  if(result.error||!result.data)return error(503)
  if(result.data.paused)return error(423)
  return Response.json({...result.data,signed},{headers:responseHeaders})
 }
 if(!guestMeet&&access!==200&&!(verified&&allowed))return error(access)
 const tabHeader=req.headers.get('x-groove-tab')||''
 if(guestMeet&&!tabPattern.test(tabHeader))return error(403)
 const id=guestMeet?'guest:'+createHash('sha256').update('guest:'+tabHeader).digest('hex'):createHash('sha256').update('groove:'+user!.googleSub).digest('hex')
 const token=createHash('sha256').update(id+tabHeader).digest('hex')
 if(spotlight){
  if(!tabPattern.test(tabHeader)||req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
  const raw=await req.text()
  if(raw.length>256)return error(413)
  let body
  try{body=JSON.parse(raw)}catch{return error(400)}
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>k!=='ownerKey'))return error(400)
  if(guestMeet?body.ownerKey!==undefined:body.ownerKey!==id)return error(403)
  // The server chooses the hour and roster. No client-supplied clock or player.
  const {data,error:e}=await studioClient().rpc('groove_spotlight',{who:id})
  return e||!data?error(503):Response.json(data,{headers})
 }
 if(career){
  if(!tabPattern.test(tabHeader)||req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
  const raw=await req.text()
  if(raw.length>6144)return error(413)
  let body
  try{body=JSON.parse(raw)}catch{return error(400)}
  if(!body||typeof body!=='object'||(guestMeet?body.ownerKey!==undefined:body.ownerKey!==id))return error(403)
  const cuts=await studioPlaylist(beta)
  const result=await careerRequest(body,id,token,guestMeet,cuts?.bpms??[],async (who,op,payload)=>{
   const {data,error:e}=await studioClient().rpc('groove_career',{who,device:token,op,payload})
   if(e)throw Error('Progress service unavailable')
   return data
  },extendedStudios,cuts?.handCuts)
  return typeof result==='number'?error(result):Response.json(result,{headers})
 }
 if(ranking){
  if(!tabPattern.test(tabHeader)||req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
  const raw=await req.text()
  if(raw.length>4096)return error(413)
  const {ownerKey,level,action,taps,attempt}=JSON.parse(raw)
  if(guestMeet?ownerKey!==undefined:ownerKey!==id)return error(403)
  const hand=handChart(level,extendedStudios)
  if(!Number.isInteger(level)||(!studioCharts[level]&&!hand)||!['start','finish','read'].includes(action))return error(400)
  const points=action==='finish'?studioScore(level,taps,extendedStudios):null
  if(action==='finish'&&(points===null||typeof attempt!=='string'||!tabPattern.test(attempt)))return error(400)
  const ticket=action==='start'?randomUUID():action==='finish'?attempt:null
  // Require at least the playable duration, allowing for latency during the eight-beat intro.
  const cuts=await studioPlaylist(beta)
  const chartBpm=hand&&cuts?handRecording(level,hand.track,cuts.bpms,cuts.handCuts)?.bpm:
   cuts?.bpms[level]??studioCharts[level]?.[0]
  if(!chartBpm)return error(503)
  const duration_ms=Math.floor((level<12?16:32)*60000/chartBpm)
  // Only the already validated taps can drive stage accents. Store relative
  // beats at millibeat precision, without wall-clock or per-hand identifiers.
  const replay=action==='finish'?(hand?[...taps.L,...taps.R].sort((a,b)=>a-b):taps)
   .map((v:number)=>Math.round(v*1000)/1000):undefined
  const {data,error:e}=await studioClient().rpc('groove_studio_board',{
   who:id,device:token,op:action,lvl:level,ticket,points,duration_ms,...(replay?{replay}:{})
  })
  if(e||data==null)return error(e?503:409)
  // A nickname can be reused. Confirm the winning actor privately and
  // return only a boolean on this player's finish, never a player ID.
  if(action==='finish'&&Array.isArray(data)&&data[0]?.score===points){
   try{
    const top=await studioClient().from('groove_studio_top').select('actor,score').eq('lesson',level)
     .order('score',{ascending:false}).order('finished',{ascending:false}).order('placement',{ascending:false})
     .limit(1).maybeSingle()
    if(!top.error&&top.data?.actor===id&&top.data?.score===points)data[0].firstPlace=true
   }catch{ /* The score is already posted if the optional crown lookup is unavailable. */ }
  }
  return Response.json(action==='start'?{attempt:ticket}:data,{headers})
 }
 if(tracking){
  if(req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
  const uuid=(v:unknown)=>typeof v==='string'&&tabPattern.test(v)
  if(!uuid(tabHeader))return error(403)
  const raw=await req.text()
  if(raw.length>4096)return error(413)
  let payload
  try{payload=JSON.parse(raw)}catch{return error(400)}
  const {ownerKey,visit,visitor,previous,bucket,seq,ms,counters}=payload||{}
  if(guestMeet?ownerKey!==undefined||!uuid(visitor)||previous!==null:ownerKey!==id||visitor!==null||(previous!==null&&!uuid(previous)))return error(403)
  if(!uuid(visit)||!uuid(bucket)||!Number.isInteger(seq)||seq<1||seq>10000||
     !Number.isInteger(ms)||ms<0||ms>3600000||!counters||typeof counters!=='object'||Array.isArray(counters))return error(400)
  for(const [key,n] of Object.entries(counters)){
   if((!/^(?:(?:start|fail|pass)(?:[0-9]|[12][0-9]|3[0-5])|studio[0-8]|shop[0-3]|buy(?:[0-9]|10|V2_(?:[7-9]|1[0-9]|2[0-3])|V3_9)|(?:battle|round)[1-5])$/.test(key))||
    typeof n!=='number'||!Number.isInteger(n)||n<1||n>10000||(key.startsWith('buy')&&(guestMeet||n!==1)))return error(400)
  }
  const {error:failure}=await studioClient().rpc('groove_track_geo',{who:id,device:token,
   visitor:guestMeet?createHash('sha256').update('district-visitor:'+visitor).digest('hex'):null,
   session_key:visit,bucket,sequence_no:seq,elapsed:ms,stats:counters,previous_guest:previous,
   ...await activityGeography(req.headers,bucket,payload.locationReceipt)})
  return error(failure?503:204)
 }
 if(legends){
  if(req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json'||!/^[a-f0-9-]{36}$/.test(tabHeader))return error(403)
  const {ownerKey,visitor,crew=null,day=null,revision=0}=await req.json()
  if(guestMeet?typeof visitor!=='string'||!/^[a-f0-9-]{36}$/.test(visitor):ownerKey!==id)return error(403)
  if(crew!==null&&(!Number.isInteger(crew)||crew<0||crew>5||typeof day!=='string'||!Number.isSafeInteger(revision)))return error(400)
  const who=guestMeet?'guest:'+createHash('sha256').update('legends:'+visitor).digest('hex'):id
  const {data,error:failure}=await studioClient().rpc('groove_legends',{who,device:token,crew_no:crew,expected:day,rev:revision})
  if(failure||!data)return error(503)
  return data.paused?error(423):Response.json(data,{headers})
 }
 async function daily(slot:number|null=null,day:string|null=null,rev=0){
  const {data,error:failure}=await studioClient().rpc('groove_daily',{who:id,device:token,box_no:slot,expected:day,rev})
  if(failure||!data)throw Error('Gift service unavailable')
  return data
 }
 if(gift){
  if(req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json'||!/^[a-f0-9-]{36}$/.test(tabHeader))return error(403)
  const raw=await req.text()
  if(raw.length>512)return error(413)
  const {ownerKey,slot=null,day=null,revision=0}=JSON.parse(raw)||{}
  if(!Number.isSafeInteger(revision)||revision<0||revision>(guestMeet?100:2147483647))return error(400)
  if(!guestMeet&&ownerKey!==id)return error(403)
  if(slot!==null&&(![0,1,2].includes(slot)||typeof day!=='string'||!Number.isSafeInteger(revision)))return error(400)
  const info=await daily(slot,day,revision)
  return info.paused?error(423):info.stale?error(409):Response.json(info,{headers})
 }
 async function device(op:string,args:Record<string,unknown>){
  if(!/^[a-f0-9-]{36}$/.test(tabHeader))return error(423)
  const {data,error:e}=welcomeEnabled&&op==='meet'
    ?await studioClient().rpc('groove_welcome_meet',{who:id,device:token,args,ticket:guestMeet?ticket:null})
    :await studioClient().rpc(guestMeet?'groove_guest':'groove_device',{who:id,device:token,op,args})
  if(e)return error(e.message==='unavailable'?409:503)
  if(data?.paused)return error(423)
  if(data?.stale)return error(409)
  // Older tabs index a shorter model list. Only downgrade their view of other players.
  if(op==='meet'&&req.headers.get('x-groove-wardrobe')!=='2'){
   for(const peer of [...(data?.peers??[]),data?.duel]){
    const look=peer?.outfit
    if(!look)continue
    peer.outfit={...look,hat:look.hat>6?1:look.hat,shoes:look.shoes>5?0:look.shoes,
     hair:look.hair>7?0:look.hair,outfit:look.outfit>21?0:look.outfit}
   }
  }
  return Response.json(data,{headers})
 }
 if(file==='checkout'&&preview){
  if(req.method!=='POST'||req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
  const {ownerKey,sku}=await req.json()
  if(ownerKey!==id||!['zoot','rope'].includes(sku))return error(400)
  const url=await openCheckout(id,sku)
  return url?Response.json({url},{headers}):error(409)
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
 if(file==='meet'||guestMeet){
 if(req.method!=='POST'||req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
 const body=await req.text()
 if(body.length>4096)return error(413)
 const {tab,area,x,z,yaw,cmd,target='',match_id=null,taps,series=1,bars=4,attempt=1,ownerKey,appearance}=JSON.parse(body)
 if(guestMeet&&(!valid(appearance,[],[],0,empty,false,extendedStudios)||appearance.owned!==undefined||ownerKey!==undefined||(!welcomeEnabled&&appearance.tour!==undefined)))return error(400)
 let pts:number|null=null
 if(cmd&&(![4,8].includes(bars)||![1,3,5].includes(series)||!Number.isSafeInteger(attempt)||attempt<1||(!guestMeet&&ownerKey!==id)||!['poll','wave','reply','dismiss','invite','accept','cancel','score'].includes(cmd)||typeof target!=='string'||target.length>16||(cmd==='score'&&(!Array.isArray(taps)||typeof match_id!=='string'||!/^[a-f0-9-]{36}$/.test(match_id)))))return error(400)
 if(typeof tab!=='string'||!/^[a-f0-9-]{36}$/.test(tab)||(!['city','club','leave','private'].includes(area)||(area==='private'&&cmd!=='poll'))||![x,z,yaw].every(n=>Number.isFinite(n)&&Math.abs(n)<100))return error(400)
 if(tab!==tabHeader||!cmd)return error(423)
 if(cmd==='score'){
   const {data:round,error:failure}=await studioClient().from('groove_duels')
     .select('a,b,seed,round_bars,expires').eq('id',match_id).eq('phase','play').eq('turn_no',attempt).maybeSingle()
   if(failure)return error(503)
   if(!round||(round.a!==token&&round.b!==token))return error(409)
   pts=battleScore(round,taps,Date.now(),(await sharedPlaylist(beta))?.bpms)
   if(pts===null)return error(400)
 }
 return device('meet',{...(guestMeet?{outfit:appearance.style,medals:appearance.stars}:{}),zone:area,px:x,pz:z,angle:yaw,cmd,target,match_id,pts,series,attempt,bars})
 }
 if(file!=='save')return asset(file,req,beta)
 // Recheck the verified owner on every read and write. The grant is never part of state.
 const unlimitedCoins=beta&&access===200&&process.env.GROOVE_OWNER_UNLIMITED_COINS==='1'
 if(req.method==='GET'){
 const {data,error:e}=await table().select('revision,state').eq('player_id',id).maybeSingle()
 return e?error(503):Response.json({...(data??{revision:0,state:empty}),email:user!.email,ownerKey:id,...(unlimitedCoins?{unlimitedCoins:true}:{}),...(preview?await storeStatus(id):{})},{headers})
 }
 if(req.headers.get('origin')!=='https://'+req.headers.get('host')||req.headers.get('content-type')!=='application/json')return error(403)
 const raw=await req.text()
 if(raw.length>4096)return error(413)
 const {revision,state,ownerKey,importWelcome}=JSON.parse(raw)||{}
 if(ownerKey!==id)return error(409)
 if(!Number.isSafeInteger(revision)||revision<0)return error(400)
 let previous=empty
 if(revision>0){
  const {data,error:e}=await table().select('revision,state').eq('player_id',id).maybeSingle()
  if(e)return error(503)
  if(!data||data.revision!==revision)return error(409)
  previous=data.state
 }
 if(state?.tour!==undefined&&!welcomeEnabled)return error(400)
 // A client predating the tour may omit it while editing an otherwise current save.
 if(previous.tour&&state&&typeof state==='object'&&state.tour===undefined)state.tour=previous.tour
 // Older tabs predate rival unlocks and the equipped move.
 if(previous.rivalWins&&state&&typeof state==='object'&&state.rivalWins===undefined)state.rivalWins=previous.rivalWins
 if(previous.style?.dance!==undefined&&state?.style&&typeof state.style==='object'&&state.style.dance===undefined)state.style.dance=previous.style.dance
 const rewards=(state?.style?.hat===6||state?.style?.outfit===20||state?.style?.outfit===21||state?.owned?.length)?await daily():null
 if(rewards?.paused)return error(423)
 const rare=preview&&(state?.style?.outfit===10||state?.style?.chain===3)?(await storeStatus(id)).rare:[]
 // Older tabs must reload before buying a repriced item.
 if(Array.isArray(state?.owned)&&state.owned.every(Number.isInteger)){
  const added=state.owned.filter((i:number)=>!previous.owned?.includes(i))
  if(added.includes(7)||added.includes(8))return error(409)
  // Ask a tab still using the old wallet mode to reload before accepting a purchase.
  if(added.length&&state.shopSpent!==undefined){
   const claimedFree=state.shopSpent===purchaseTotal([],previous)
   if(claimedFree!==unlimitedCoins)return error(409)
  }
  if(state.shopSpent===undefined&&added.some((i:number)=>i===9||i===10))return error(409)
  if(added.includes(9)&&state.shopSpent===purchaseTotal(state.owned,previous)-(3900-2500))return error(409)
 }
 // Mission coins live in an independent ledger. Only consult it when a
 // purchase needs that credit, never trust a balance passed by a client.
 if(!valid(state,rare,rewards?.wear,rewards?.coins,previous,unlimitedCoins,extendedStudios)){
  if(!Array.isArray(state?.owned)||!state.owned.length)return error(400)
  const {data:earned,error:failure}=await studioClient().rpc('groove_career',{who:id,device:token,op:'balance',payload:{}})
  if(failure||!Number.isSafeInteger(earned?.coins))return error(503)
  if(!valid(state,rare,rewards?.wear,(rewards?.coins??0)+earned.coins,previous,unlimitedCoins,extendedStudios))return error(400)
 }
 if(state.owned?.length)state.shopSpent=purchaseTotal(state.owned,previous,unlimitedCoins)
 // Preserve previously earned, out-of-order passes without allowing new gaps.
 const passes=new Set<number>(state.passes)
 // A tab opened before the expansion must not erase earned levels or stars.
 if(previous.passes?.some(i=>!passes.has(i))||previous.stars?.some(i=>!state.stars.includes(i)))return error(409)
 const gaps=state.passes.filter((i:number)=>Array.from({length:i},(_,n)=>n).some(n=>!passes.has(n)))
 if(gaps.some((i:number)=>!previous.passes.includes(i)))return error(400)
 if(importWelcome===true){
  if(!welcomeEnabled||!ticket||!/^[a-f0-9-]{36}$/.test(tabHeader))return error(409)
  const {data,error:e}=await studioClient().rpc('groove_welcome_import',{who:id,device:token,ticket,args:{revision,state}})
  if(e||!data)return error(503)
  return data.paused?error(423):data.stale?error(409):Response.json(data,{headers})
 }
 return device('save',{revision,state})
}
export const GET=(req:Request,ctx:Context)=>handle(req,ctx).catch(()=>error(503))
export const POST=GET
