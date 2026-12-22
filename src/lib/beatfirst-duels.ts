import { createHash, randomUUID } from 'node:crypto'
import { identityFromSession } from '../components/beatfirst-preview/progress'
import { randomNickname } from '../../studio/nickname'
import { readBody, replay } from './beatfirst-studio-service'

type Pair<T> = [T,T]
type State = {
  level:number, format:1|3|5, names:Pair<string>, wins:Pair<number>, round:number,
  token:string, pending:Pair<number|null>, last:Pair<number>|null,
  status:'invited'|'active'|'declined'|'finished'|'cancelled'
}
export type Duel = {id:string,sender:string,opponent:string|null,invitee:string,state:State,version:number,updated_at?:string}
export type MatchView = {
  id:string,level:number,format:1|3|5,status:State['status'],host:boolean,
  you:string,friend:string,wins:number,losses:number,round:number,
  last:Pair<number>|null,submitted:boolean,token:string|null,friendReady:boolean,updatedAt?:string
}
export interface DuelStore {
  reserve(duel:Duel):Promise<boolean>
  load(id:string):Promise<Duel|null>
  list(user:string,invitee:string):Promise<Duel[]>
  update(duel:Duel):Promise<boolean>
  nickname(user:string):Promise<string|null>
}
type Deps={
  session:()=>Promise<unknown>,store:()=>DuelStore,
  invite:(email:string,id:string,name:string,level:number,format:number)=>Promise<void>,
  emailEnabled:boolean
}
const isId=(id:unknown):id is string=>typeof id==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)
function gmail(value:unknown) {
  if(typeof value!=='string')return ''
  const email=value.trim().toLowerCase()
  return /^[a-z0-9]+(?:\.[a-z0-9]+)*@gmail\.com$/.test(email) && email.length<=73?email:''
}
function key(email:string) {
  // Gmail dot aliases belong to the same account. Do not store the address.
  const [local,domain]=email.toLowerCase().split('@')
  const canonical=['gmail.com','googlemail.com'].includes(domain)?local.split('+')[0].replaceAll('.','')+'@gmail.com':email
  return createHash('sha256').update('beatfirst-duel:'+canonical).digest('hex')
}
function seat(d:Duel,user:string,address:string) {
  if(d.sender===user)return 0
  if(d.opponent===user || (!d.opponent && d.invitee===address))return 1
  return null
}
function present(d:Duel,side:0|1):MatchView {
  const s=d.state,other=1-side
  return {
    id:d.id,level:s.level,format:s.format,status:s.status,host:side===0,
    you:s.names[side],friend:s.names[other],wins:s.wins[side],losses:s.wins[other],round:s.round,
    last:s.last?[s.last[side],s.last[other]]:null,submitted:s.pending[side]!==null,
    friendReady:s.status==='active' && s.pending[other]!==null,
    token:s.status==='active' && s.pending[side]===null?s.token:null
  }
}
const json=(body:unknown,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'private, no-store'}})
const fail=(error:string,status=400)=>json({error},status)
export async function duelRequest(req:Request,deps:Deps) {
  try {
    if(req.method!=='POST' || req.headers.get('origin')!==new URL(req.url).origin ||
      req.headers.get('content-type')?.split(';')[0].trim()!=='application/json')return fail('Open BeatFirst to play.',403)
    const session=await deps.session()
    const user=identityFromSession(session)
    const email=(session as {user?:{email?:unknown}}|null)?.user?.email
    if(!user || typeof email!=='string' || !email.includes('@'))return fail('Sign in with Google to play.',401)
    if(req.headers.get('x-beatfirst-owner')!==user)return fail('Account changed. Reload BeatFirst.',409)
    const address=key(email.toLowerCase())
    let body:Record<string,unknown>
    try{body=await readBody(req)}catch{return fail('Check your challenge and try again.')}
    const {action,id,level,format}=body
    const store=deps.store()
    if(action==='list'){
      const matches=(await store.list(user,address)).flatMap(d=>{
        const i=seat(d,user,address)
        return i===null?[]:[{...present(d,i),updatedAt:d.updated_at}]
      })
      return json({matches,emailEnabled:deps.emailEnabled})
    }
    if(!isId(id))return fail('Invalid challenge.')
    if(action==='create'){
      if(!deps.emailEnabled)return fail('Challenge email is currently off.',503)
      const recipient=gmail(body.email)
      if(!recipient || key(recipient)===address)return fail('Enter a friend’s Gmail address.')
      if(typeof level!=='number'||!Number.isInteger(level)||level<1||level>24||
        (format!==1 && format!==3 && format!==5))return fail('Select a level and format.')
      const name=await store.nickname(user) || randomNickname()
      const duel:Duel={id,sender:user,invitee:key(recipient),opponent:null,version:0,state:{
        level,format,names:[name,'Friend'],wins:[0,0],pending:[null,null],round:1,last:null,status:'invited',token:''
      }}
      if(!await store.reserve(duel))return fail('Check your matches for an existing invite or try again later.',429)
      try{await deps.invite(recipient,id,name,level,format)}
      catch{return fail('Email delivery is unconfirmed. Check your matches before inviting again.',503)}
      return json({match:present(duel,0)})
    }
    // Compare and swap on version. If both players post together, retry against
    // the other submitted score. Only one request can settle a given round.
    for(let attempt=0;attempt<3;attempt++){
      const d=await store.load(id)
      const side=d && seat(d,user,address)
      if(!d || side===null)return fail('Open this challenge with the invited Google account.',404)
      const s=d.state
      // A lost response on the deciding play must still let the player see the
      // final result without awarding another win or replaying the match.
      if(action==='view'||(action==='submit' && s.status==='finished' && body.token===s.token)){
        return json({match:present(d,side)})
      }
      if(action==='accept' && side===1 && s.status==='invited'){
        d.opponent=user
        s.names[1]=await store.nickname(user) || randomNickname()
        s.status='active'
        s.token=randomUUID()
      }else if(action==='decline' && side===1 && s.status==='invited'){
        s.status='declined'
      }else if(action==='cancel' && side===0 && s.status==='invited'){
        s.status='cancelled'
      }else if(action==='submit' && s.status==='active'){
        if(body.token!==s.token || s.pending[side]!==null)return json({match:present(d,side)})
        const result=replay({type:'attempt',levelId:s.level,id:s.token,taps:body.taps})
        if(!result || 'score' in body || 'level' in body)return fail('This round could not be scored.')
        s.pending[side]=result.score
        const [a,b]=s.pending
        if(a!==null && b!==null){
          s.last=[a,b]
          if(a!==b)s.wins[a>b?0:1]++
          s.pending=[null,null]
          if(Math.max(...s.wins)>s.format/2)s.status='finished'
          else {s.round++;s.token=randomUUID()}
        }
      }else return fail('This match has changed. Refresh your matches.',409)
      if(await store.update(d))return json({match:present(d,side)})
    }
    return fail('Refresh your matches to see the latest result.',409)
  }catch{return fail('Challenges are unavailable right now. Try again later.',503)}
}
