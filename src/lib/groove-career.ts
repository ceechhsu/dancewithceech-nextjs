import { createHash, randomUUID } from 'node:crypto'
import { patterns, studioCharts, tapScore } from '@/lib/groove-score'

type Body = Record<string,unknown>
type Rpc = (who:string,op:string,payload:Body)=>Promise<Body|null>
const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(v)
const guestId=(v:string)=>'guest:'+createHash('sha256').update('career:'+v).digest('hex')
const slugFor=(index:number,bars:number)=>'instrumental-native-'+String(index+1).padStart(2,'0')+(index<12&&bars===8?'-8':'')
const signature=[{slug:'instrumental-swish-swish-snl',bpm:120,bars:4},{slug:'instrumental-bye-bye-bye',bpm:86.28,bars:8}]

// Use the mission date from Supabase so every player gets the same challenge.
// Each shuffled deck is played once. Only swap the first draw if it conflicts
// with yesterday, leaving the final draw untouched for the next cycle.
function draw(day:number,size:number,width:number){
 const cycle=Math.floor(day*width/size)
 const shuffle=(round:number)=>{
  const bytes=createHash('sha256').update('groove-rivals:'+size+':'+round).digest()
  const deck=Array.from({length:size},(_,i)=>i)
  for(let i=size-1;i>0;i--){
   const j=bytes[i]%(i+1)
   ;[deck[i],deck[j]]=[deck[j],deck[i]]
  }
  return deck
 }
 const deck=shuffle(cycle)
 const offset=day*width%size
 const previous=shuffle(cycle-1).slice(-width)
 // At most two pairs can touch either of the previous two songs.
 for(let i=0;i<size;i+=width){
  if(deck.slice(i,i+width).some(n=>previous.includes(n)))continue
  if(i)for(let j=0;j<width;j++)[deck[j],deck[i+j]]=[deck[i+j],deck[j]]
  break
 }
 return deck.slice(offset,offset+width)
}

// Each Rio mask retains Nova's four taps and adds one eighth-note offbeat.
const rivalPairs=[[0,0],[1,1],[2,3],[4,4],[6,5]]
function practice(bpms:number[],date:unknown){
 const day=Date.parse(String(date)+'T00:00:00Z')/86400000
 if(!Number.isInteger(day))return []
 const songs=draw(day,24,2)
 const pair=rivalPairs[draw(day,rivalPairs.length,1)[0]]
 return [0,1].map(n=>{
  const mask=patterns[n][pair[n]],bars=4,index=songs[n]
  const errors=n?[.02,-.03,.16,0,-.12,.01,.07,-.02]:[.01,.12,-.18,.09,.21,-.04,-.19,.02]
  const taps=[...mask.repeat(bars)].flatMap((bit,i)=>bit==='1'?[i/2]:[])
   .map((beat,i)=>beat+errors[i%errors.length])
  return {id:n?'practice-rio':'practice-nova',house:true,own:false,nickname:n?'Rio':'Nova',
   outfit:n?{look:0,skin:3,hair:3,hat:1,outfit:2,shoes:1,dance:2}:{look:1,skin:1,hair:2,hat:1,outfit:1,shoes:0,dance:0},
   medals:[],mask,bars,seed:n?46:0,slug:bpms.length?slugFor(index,bars):null,
   bpm:bpms[index]??(n?110:94),taps,score:tapScore(mask,bars,taps)}
 })
}
function withPractice(data:Body,bpms:number[]){
 const recordings:Body[]=Array.isArray(data.ghosts)&&bpms.length?data.ghosts:[]
 return {...data,ghosts:[...recordings,...practice(bpms,data.day)]}
}

function validChart(body:Body,bpms:number[],day:unknown){
 const {kind,mask,bars,slug,bpm,seed,target}=body
 const level=body.level as number,opponent=body.opponent as number
 if(!Number.isInteger(level)||!Number.isInteger(opponent)||typeof bpm!=='number'||bpm<50||bpm>220||
    typeof mask!=='string'||(bars!==4&&bars!==8))return false
 if(kind==='lesson'){
  const chart=studioCharts[level]
  return !!chart&&opponent===0&&bars===(level<12?4:8)&&mask===chart[1]&&
   bpm===(bpms[level]??chart[0])&&slug===(bpms.length?slugFor(level,bars):null)&&target===null&&seed===null
 }
 if(kind!=='battle'||opponent<1||opponent>5||level!==0)return false
 if(opponent===3){
  if(typeof seed!=='number'||!Number.isSafeInteger(seed)||seed<0||target!==null||
     mask!==patterns[Math.floor(seed/23)%2][Math.floor(seed/46)%8])return false
  const i=Math.floor(seed/368)%24
  return bpms.length?slug===slugFor(i,bars)&&bpm===bpms[i]:slug===null&&bpm===90+seed%23
 }
 const nova=opponent===1
 if(typeof target!=='number'||!Number.isInteger(target)||target<(nova?70:80)||target>(nova?85:95)||
    bars!==(opponent===5?8:4)||!patterns[nova?0:1].includes(mask))return false
 if(!bpms.length)return slug===null&&typeof seed==='number'&&Number.isSafeInteger(seed)&&seed>=0&&
    Number.isInteger(bpm)&&bpm>=(nova?84:104)&&bpm<=(nova?100:120)
 if(seed!==null)return false
 if(opponent>=4)return slug===signature[opponent-4].slug&&bpm===signature[opponent-4].bpm
 const daily=practice(bpms,day)[opponent-1]
 return !!daily&&slug===daily.slug&&bpm===daily.bpm&&mask===daily.mask
}

export async function careerRequest(body:Body,id:string,device:string,guest:boolean,bpms:number[],rpc:Rpc){
 const {action,visitor}=body
 if(!device||guest&&!uuid(visitor))return 403
 const who=guest?guestId(visitor as string):id
 if(action==='peers'){
  const peers=body.peers
  if(!Array.isArray(peers)||peers.length>20||peers.some(p=>typeof p!=='string'||!/^[0-9a-f]{16}$/.test(p)))return 400
  return await rpc(id,'peers',{peers})??409
 }
 const call=(op:string,payload:Body={})=>rpc(who,op,payload)
 const result=(data:Body|null)=>data?withPractice(data,bpms):409
 if(action==='read')return result(await call('read'))
 if(action==='remove')return guest?403:result(await call('remove'))
 if(action==='import'){
  if(guest||!uuid(visitor))return 403
  return result(await call('import',{guestKey:guestId(visitor)}))
 }
 if(action==='begin'){
  let chart:Body
  if(body.kind==='ghost'){
   const data=await call('read')
   if(!data)return 409
   const ghost=withPractice(data,bpms).ghosts.find(g=>g.id===body.ghostId)
   // Never let a client substitute a different pattern or opponent score.
   if(!ghost||['slug','bpm','mask','bars'].some(k=>body[k]!==ghost[k as keyof typeof ghost])||
      ghost.score!==body.target||ghost.seed!==body.seed)return 409
   chart={kind:'ghost',level:0,opponent:3,ghostId:ghost.id,mask:ghost.mask,bpm:ghost.bpm,
    bars:ghost.bars,slug:ghost.slug,seed:ghost.seed,target:ghost.score}
  }else{
   const daily=bpms.length&&body.kind==='battle'&&(body.opponent===1||body.opponent===2)
   const data=daily?await call('read'):null
   if(daily&&!data)return 409
   if(!validChart(body,bpms,data?.day))return 400
   const {kind,level,opponent,mask,bars,bpm,slug,seed,target}=body
   chart={kind,level,opponent,mask,bars,bpm,slug,seed,target}
  }
  const ticket=randomUUID()
  // Start while the four-beat demo and four-beat count-in play. Allow
  // request latency but never accept less than the full scored duration.
  const durationMs=Math.floor(Number(chart.bars)*4*60000/Number(chart.bpm))
  const issued=await call('begin',{...chart,ticket,durationMs})
  return issued?{ticket}:409
 }
 if(action==='finish'){
  const {ticket,taps}=body
  if(!uuid(ticket)||!Array.isArray(taps)||taps.length>64)return 400
  const attempt=await call('get',{ticket})
  if(!attempt)return 409
  const score=tapScore(String(attempt.mask),Number(attempt.bars),taps)
  if(score===null)return 400
  return result(await call('finish',{ticket,score,taps,share:!guest&&body.share===true}))
 }
 return 400
}
