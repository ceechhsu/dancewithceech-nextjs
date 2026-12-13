import { identityFromSession, type EngagementRewards } from '../src/components/beatfirst-preview/progress'
import { accountRewards } from './points'
import { signOutAfterAttendanceCleanup } from '../src/components/beatfirst-preview/logout'
import { createScoresPanel, type ScoresView } from './scores-panel'
import { lessons, passed, progressKey, readBests } from './lessons'
import { passKey, readPass, type GuestPass } from './access'

type Result = ScoresView['recent'][number] & { id: string }
type Pending = { result:Result, taps:number[] }
type Snapshot = Pick<ScoresView, 'level'|'entries'|'profile'> & {
  owner:string|null
  progress:null|{bestScores:Record<string,number>,attemptCount:number,recent:Result[]}
}
const connected = /^\/(?:beat-first\/?|beatfirst-v2\/(?:index\.html)?)$/.test(location.pathname)
const historyKey='beatfirst-studio-v2/guest-history-1'
const offline='Scores are unavailable. Refresh to retry.'
const pendingAttendance='Sync or discard pending attendance changes before signing out. If already synced, allow website storage and retry.'
const changed='Account changed. Reload the game to continue.'
export class SessionCheckError extends Error {}

function returningPass() {
  const url=new URL(location.href)
  const marker=url.searchParams.get('continue')
  if(!marker) return null
  url.searchParams.delete('continue')
  history.replaceState(history.state,'',url)
  try {
    const pass=readPass(sessionStorage.getItem(passKey),marker,Date.now())
    if(pass) sessionStorage.removeItem(passKey)
    return pass
  } catch { return null }
}
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID()
  const bytes=crypto.getRandomValues(new Uint8Array(16))
  bytes[6]=bytes[6]&15|64
  bytes[8]=bytes[8]&63|128
  return Array.from(bytes,(v,i)=>([4,6,8,10].includes(i)?'-':'')+v.toString(16).padStart(2,'0')).join('')
}

async function request(url:string, options:RequestInit={}) {
  const c=new AbortController()
  const timer=setTimeout(()=>c.abort(),8000)
  try {
    const response=await fetch(url,{...options,credentials:'same-origin',cache:'no-store',signal:c.signal})
    const data=await response.json()
    if (!response.ok) {
      if (response.status===401 || (response.status===409 && data.error?.includes('account changed'))) throw Error(changed)
      if (response.status===409) throw Error('That public name is taken. Choose another.')
      if (response.status===400) throw Error('Check your nickname or round and try again.')
      throw Error(offline)
    }
    return data
  } finally { clearTimeout(timer) }
}

export function createRecords(onChange:(bests:number[])=>void) {
  const dialog=document.querySelector<HTMLDialogElement>('#scoresPanel')!
  const trigger=document.querySelector<HTMLButtonElement>('#best')!
  let owner:string|null=null, known=false, busy=0, selected=1, message=''
  let guestPass:GuestPass|null=null
  let returning=returningPass()
  let redirecting=false
  async function checkSession() {
    let session:unknown
    try { session=await request('/api/auth/session') }
    catch { throw new SessionCheckError('Couldn’t check sign-in. Reconnect and try again.') }
    if(!owner || identityFromSession(session)!==owner) {
      // A different tab may have signed out or switched Google accounts.
      // Reload instead of reassigning queued scores to the new account.
      location.reload()
      throw new SessionCheckError(changed)
    }
  }
  let snapshot:Snapshot|null=null
  let checkIn:{rewards:EngagementRewards,checkInAwarded:boolean}|null=null
  let checking=false,checkInUnavailable=false
  const pacificDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'})
  async function dailyBonus() {
    if(!owner || checking || checkIn?.rewards.checkInDate===pacificDay.format(new Date())) return
    checking=true
    try {
      const data=await request('/api/beatfirst/progress/check-in',{method:'POST',headers:{'x-beatfirst-owner':owner}})
      if(!data.rewards?.checkedInToday) throw Error(offline)
      checkIn=data
      checkInUnavailable=false
    } catch {
      checkInUnavailable=true
    } finally { checking=false; render() }
  }
  const guest:number[]=[]
  let guestCount=0, guestRecent:Result[]=[]
  const pending:Pending[]=[]
  let tail=Promise.resolve()
  const prefix=()=> 'beatfirst-studio-v2/upload-1/'+owner+'/'
  function readGuest() {
    try {
      const fresh=readBests(k=>localStorage.getItem(k))
      fresh.forEach((score,i)=>{ guest[i]=Math.max(guest[i]??0,score) })
      const history=JSON.parse(localStorage.getItem(historyKey)??'null')
      if (history && Number.isSafeInteger(history.count) && history.count>=guestCount && Array.isArray(history.recent)) {
        guestCount=history.count
        guestRecent=history.recent.slice(0,5)
      }
    } catch { /* Storage may be unavailable in a private tab. */ }
  }
  readGuest()
  function bests() {
    if (!owner) return guest.slice()
    const scores:number[]=[]
    for(const [level,score] of Object.entries(snapshot?.progress?.bestScores??{})) scores[Number(level)-1]=score
    for(const {result} of pending) {
      const i=result.levelId-1
      scores[i]=Math.max(scores[i]??0,result.score)
    }
    return scores
  }
  function restorePending() {
    try {
      for(const key of Object.keys(localStorage).filter(k=>k.startsWith(prefix()))) {
        const item=JSON.parse(localStorage.getItem(key)??'null')
        if (item?.result && item.result.id && key===prefix()+item.result.id &&
            Number.isInteger(item.result.levelId) && lessons[item.result.levelId-1] &&
            Number.isInteger(item.result.score) && item.result.score>=0 && item.result.score<=100 &&
            Array.isArray(item.taps) && item.taps.length<=250) pending.push(item)
      }
      pending.sort((a,b)=>a.result.levelId-b.result.levelId)
    } catch { /* Ignore unusable local data. */ }
  }
  const panel=createScoresPanel({
    level: n=>{ selected=n; void refresh() },
    retry: ()=>void refresh(),
    profile: (displayName,listed)=>void enqueue(async()=>{
      if (!owner) return
      await sync({type:'profile',displayName,listed})
    }),
    signIn: ()=>void auth(true),
    signOut: ()=>void auth(false),
  })
  function render() {
    const progress=snapshot?.progress
    const waiting=pending.filter(p=>!progress?.recent.some(a=>a.id===p.result.id))
    const local=waiting.map(p=>p.result).reverse()
    const recent=owner?[...local,...(progress?.recent??[])].slice(0,5):guestRecent
    const rewards=checkIn && progress ? accountRewards(checkIn,progress) : undefined
    const waitingForPass=!!returning && !!owner
    const warning=waitingForPass?'Level 1 hasn’t synced. Refresh scores to retry.':pending.length?'Round waiting to sync. Refresh to retry.':message
    const needsSync=waitingForPass || pending.length>0
    trigger.dataset.sync=needsSync?(busy?'saving':'pending'):connected&&!known?'offline':owner?'account':'guest'
    document.getElementById('scoreState')!.textContent=connected?
      needsSync?(busy?'Saving…':'Sync needed'):!known?(busy?'Loading…':'Offline'):owner?(rewards?rewards.streak+'d · '+rewards.points.toLocaleString()+' pts':'My records'):'Sign in':''
    panel.render({
      bests:bests(), attemptCount:owner?(progress?.attemptCount??0)+waiting.length:guestCount,
      recent,level:selected, entries:snapshot?.level===selected?snapshot.entries:[],
      profile:snapshot?.profile??null,signedIn:!!owner,online:connected,loading:busy>0||redirecting,
      canSavePass:!!guestPass,
      rewards,message:message===changed?changed:warning||(checkInUnavailable?'Daily bonus unavailable. Refresh to retry.':''),
    })
  }
  function enqueue(work:()=>Promise<void>) {
    busy++
    render()
    tail=tail.then(async()=>{
      message=''
      try { await work() }
      catch(error) {
        if(error instanceof Error && error.message===changed && owner) location.reload()
        message=error instanceof Error && [changed,offline,pendingAttendance,'That public name is taken. Choose another.',
          'Check your nickname or round and try again.'].includes(error.message)?error.message:offline
      } finally {
        busy--
        onChange(bests())
        render()
      }
    })
    return tail
  }
  async function sync(body?:object) {
    const headers:Record<string,string>={}
    if(owner) headers['x-beatfirst-owner']=owner
    if(body) headers['Content-Type']='application/json'
    const level=selected
    const data:Snapshot=await request('/api/beatfirst/studio?level='+level,{
      headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
    })
    if(data.level!==level || !Array.isArray(data.entries) ||
        (data.owner!==null && (typeof data.owner!=='string' || !data.progress))) throw Error(offline)
    // A sign-in in a different tab must never attach this tab's guest rounds.
    if(known && owner!==data.owner) throw Error(changed)
    if(!known && data.owner) {
      owner=data.owner
      restorePending()
    }
    known=true
    snapshot=data
    if(!owner) returning=null
    void dailyBonus()
  }
  async function flush() {
    if(owner && returning) {
      // Never overwrite account progress or trust a best from guest storage.
      if(!passed(snapshot?.progress?.bestScores[1]??0)) await sync(returning)
      returning=null
    }
    while(owner && pending.length) {
      const {result:{id,levelId},taps}=pending[0]
      await sync({type:'attempt',id,levelId,taps})
      pending.shift()
      try { localStorage.removeItem(prefix()+id) } catch { /* Server de-duplicates retries. */ }
    }
  }
  function refresh() {
    if(!connected) { render(); return Promise.resolve() }
    return enqueue(async()=>{ await sync(); await flush() })
  }
  function auth(signIn:boolean) {
    if(redirecting || busy || (signIn ? owner!==null : owner===null)) return
    return enqueue(async()=>{
      if(!connected) return
      if(!signIn) {
        await flush()
        const session=await request('/api/auth/session')
        if (!session?.user?.googleSub || 'google:'+session.user.googleSub!==owner) throw Error(changed)
        try { await signOutAfterAttendanceCleanup(session.user.email,async()=>{}) }
        catch { throw Error(pendingAttendance) }
      }
      const {csrfToken}=await request('/api/auth/csrf')
      if (!csrfToken) throw Error(offline)
      let callbackUrl=location.origin+'/beat-first'
      if(signIn && guestPass) {
        try {
          sessionStorage.setItem(passKey,JSON.stringify({...guestPass,created:Date.now()}))
          callbackUrl+='?continue='+guestPass.id
        } catch {
          // Sign-in still works with disabled browser storage. In that case
          // a new player will need to play Level 1 while signed in.
        }
      }
      const {url}=await request('/api/auth/'+(signIn?'signin/google':'signout'),{
        method:'POST',headers:{'X-Auth-Return-Redirect':'1','Content-Type':'application/x-www-form-urlencoded'},
        body:new URLSearchParams({csrfToken,callbackUrl}),
      })
      if(!url) throw Error(offline)
      const next=new URL(url,location.origin)
      if(next.origin!==location.origin && !(signIn && next.origin==='https://accounts.google.com')) throw Error(offline)
      location.assign(next.href)
      redirecting=true
    })
  }
  function save(round:Omit<Result,'id'|'completedAt'>,taps:number[]) {
    const result={...round,id:uuid(),completedAt:new Date().toISOString()}
    selected=result.levelId
    if(owner) {
      const item={result,taps}
      pending.push(item)
      try { localStorage.setItem(prefix()+result.id,JSON.stringify(item)) } catch { /* Retry in this tab. */ }
      void enqueue(flush)
    } else {
      if(result.levelId!==1) return
      guestPass=passed(result.score) ? {id:result.id,taps:taps.slice(),created:Date.now()} : null
      readGuest()
      known=true
      const i=result.levelId-1
      guest[i]=Math.max(guest[i]??0,result.score)
      guestCount++
      guestRecent=[result,...guestRecent].slice(0,5)
      try {
        localStorage.setItem(progressKey(i),String(guest[i]))
        localStorage.setItem(historyKey,JSON.stringify({count:guestCount,recent:guestRecent}))
      } catch { message='This round is saved in this tab only.' }
    }
  }
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) void dailyBonus() })
  window.addEventListener('online',()=>{ if(owner && (returning || pending.length)) void enqueue(flush) })
  window.addEventListener('storage',e=>{
    if(owner || (e.key && !e.key.startsWith('beatfirst-studio-v2/'))) return
    readGuest()
    onChange(bests())
    render()
  })
  return {
    bests, save, refresh,
    signedIn:()=>!!owner,
    canSavePass:()=>!!guestPass && connected,
    checkSession,
    async continueWithGoogle() {
      if(!guestPass || !connected || owner || redirecting) return
      await tail
      await auth(true)
      if(!redirecting && !dialog.open) {
        render()
        dialog.showModal()
      }
    },
    open(level:number) {
      selected=level
      render()
      dialog.showModal()
      void refresh()
    },
  }
}
