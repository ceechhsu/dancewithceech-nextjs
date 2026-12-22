import { identityFromSession, type EngagementRewards } from '../src/components/beatfirst-preview/progress'
import { accountRewards } from './points'
import { signOutAfterAttendanceCleanup } from '../src/components/beatfirst-preview/logout'
import { createScoresPanel, type ScoresView } from './scores-panel'
import { phaseAt, launch, end } from '../src/lib/beatfirst-trial'
import { signedIn } from './activity'
import { lessons, passed, cleared, configureRules, guestLimit, progressKey, readBests } from './lessons'
import { passKey, readHandoff, type GuestPass } from './access'

type Result = ScoresView['recent'][number] & { id: string }
type Pending = { result:Result, taps:number[] }
type Snapshot = Pick<ScoresView, 'level'|'entries'|'profile'|'notice'> & {
  owner:string|null
  now:string
  progress:null|{bestScores:Record<string,number>,attemptCount:number,recent:Result[]}
}
const connected = /^\/(?:beat-first\/?|beatfirst-v2\/(?:index\.html)?)$/.test(location.pathname)
const historyKey='beatfirst-studio-v2/guest-history-1'
const offline='Scores are unavailable. Refresh to retry.'
const pendingAttendance='Sync or discard pending attendance changes before signing out. If already synced, allow website storage and retry.'
const changed='Account changed. Reload the game to continue.'
export class SessionCheckError extends Error {}

const proofKey=passKey+'/proof'
const loginKey=passKey+'/login'
const preferenceKey=passKey+'/top10'
function returningPreference() {
  const url=new URL(location.href)
  const marker=url.searchParams.get('board')
  if(!marker)return
  url.searchParams.delete('board')
  history.replaceState(history.state,'',url)
  try {
    const saved=JSON.parse(sessionStorage.getItem(preferenceKey)??'null')
    sessionStorage.removeItem(preferenceKey)
    const elapsed=Date.now()-saved?.created
    if(marker===saved?.marker && elapsed>=0 && elapsed<900000 && typeof saved.listed==='boolean')return saved.listed as boolean
  } catch {}
}
function returningPass() {
  const url=new URL(location.href)
  const marker=url.searchParams.get('continue')
  if(!marker) return []
  url.searchParams.delete('continue')
  history.replaceState(history.state,'',url)
  try {
    const pass=readHandoff(sessionStorage.getItem(passKey),marker,Date.now())
    if(pass.length) sessionStorage.removeItem(passKey)
    return pass
  } catch { return [] }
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
  let proofs:(GuestPass & {score:number})[]=[]
  let refreshAt=Infinity
  try {
    const saved=JSON.parse(sessionStorage.getItem(proofKey) || '[]')
    if(Array.isArray(saved) && saved.length<=2 && saved.every(p=>p?.id && Array.isArray(p.taps) &&
      Date.now()-p.created<86400000 && Number.isInteger(p.score))) proofs=saved
  } catch {}
  function transferable() {
    if(!proofs[0] || !passed(proofs[0].score)) return []
    return proofs.slice(0,guestLimit()).filter((p,i)=>passed(p.score,i))
  }
  function restoreRules(data:Snapshot) {
    const active=phaseAt(data.now)==='trial'
    configureRules(active)
    refreshAt=performance.now()+(Date.parse(active?end:launch)-Date.parse(data.now))
    if(!Number.isFinite(refreshAt) || refreshAt<=performance.now()) refreshAt=Infinity
    if(!owner) readGuest()
  }
  let preference=returningPreference()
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
    dismiss: id=>void enqueue(()=>sync({type:'dismissTie',id})),
    signIn: ()=>void auth(true),
    signOut: ()=>void auth(false),
  })
  // Include the Scores checkbox, which is created by createScoresPanel.
  const choices=Array.from(document.querySelectorAll<HTMLInputElement>('.guestBoard input'))
  choices.forEach(input=>input.onchange=()=>choices.forEach(c=>{ c.checked=input.checked }))
  function render() {
    const progress=snapshot?.progress
    const waiting=pending.filter(p=>!progress?.recent.some(a=>a.id===p.result.id))
    const local=waiting.map(p=>p.result).reverse()
    const recent=owner?[...local,...(progress?.recent??[])].slice(0,5):guestRecent
    const rewards=checkIn && progress ? accountRewards(checkIn,progress) : undefined
    const waitingForPass=returning.length>0 && !!owner
    const warning=waitingForPass?'Your pass hasn’t synced. Refresh scores to retry.':pending.length?'Round waiting to sync. Refresh to retry.':message
    const needsSync=waitingForPass || pending.length>0
    trigger.dataset.sync=needsSync?(busy?'saving':'pending'):connected&&!known?'offline':owner?'account':'guest'
    document.getElementById('scoreState')!.textContent=connected?
      needsSync?(busy?'Saving…':'Sync needed'):!known?(busy?'Loading…':'Offline'):owner?(rewards?rewards.streak+'d · '+rewards.points.toLocaleString()+' pts':'My records'):'Sign in':''
    if(owner && snapshot?.notice && !needsSync)document.getElementById('scoreState')!.textContent='New rank update'
    panel.render({
      notice:owner?snapshot?.notice:undefined,
      bests:bests(), attemptCount:owner?(progress?.attemptCount??0)+waiting.length:guestCount,
      recent,level:selected, entries:snapshot?.level===selected?snapshot.entries:[],
      profile:snapshot?.profile??null,signedIn:!!owner,online:connected,loading:busy>0||redirecting,
      canSavePass:!!transferable().length,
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
      try {
        const login=Number(sessionStorage.getItem(loginKey))
        sessionStorage.removeItem(loginKey)
        sessionStorage.removeItem(proofKey)
        if(login && Date.now()-login<900000) signedIn()
      } catch {}
    }
    known=true
    snapshot=data
    restoreRules(data)
    if(!owner) {returning=[];preference=undefined}
    void dailyBonus()
  }
  const isNewPlayer=()=>!!owner && snapshot?.progress?.attemptCount===0 && !snapshot.profile
  async function flush() {
    if(owner && preference!==undefined) {
      const listed=preference
      preference=undefined
      if(isNewPlayer() && !pending.length) {
        try { await sync({type:'newPlayer',listed}) }
        catch(error) {
          if(error instanceof Error && error.message===changed) throw error
          message='Check your Top 10 settings in Scores. Your round can still be saved.'
        }
      }
    }
    while(owner && returning.length) {
      const pass=returning[0]
      const has=(n:number)=>cleared(snapshot?.progress?.bestScores[n]??0,n-1)
      if(pass.levelId===1 || has(1)) {
        if(!has(pass.levelId)) await sync({...pass,type:'guestPass'})
      }
      returning.shift()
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
  function auth(signIn:boolean, challenge?:string) {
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
      if(signIn) {
        try { sessionStorage.setItem(loginKey,String(Date.now())) } catch {}
      }
      const [guestPass,second]=transferable()
      if(signIn && !challenge && guestPass) {
        try {
          sessionStorage.setItem(passKey,JSON.stringify({...guestPass,created:Date.now(),second:second && {...second,created:Date.now()}}))
          callbackUrl+='?continue='+guestPass.id
        } catch {
          // Sign-in still works with disabled browser storage. In that case
          // a new player will need to play Level 1 while signed in.
        }
      }
      if(challenge) callbackUrl+='?challenge='+encodeURIComponent(challenge)
      if(signIn && !challenge && choices.length) {
        const marker=uuid()
        try {
          sessionStorage.setItem(preferenceKey,JSON.stringify({marker,created:Date.now(),listed:choices.every(choice=>choice.checked)}))
          callbackUrl+=(callbackUrl.includes('?')?'&':'?')+'board='+marker
        } catch { /* Missing preference never opts someone into sharing. */ }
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
  function save(round:Omit<Result,'id'|'completedAt'>,taps:number[],id=uuid()) {
    const result={...round,id,completedAt:new Date().toISOString()}
    selected=result.levelId
    if(owner) {
      const item={result,taps}
      pending.push(item)
      try { localStorage.setItem(prefix()+result.id,JSON.stringify(item)) } catch { /* Retry in this tab. */ }
      void enqueue(flush)
    } else {
      if(result.levelId>guestLimit()) return
      const slot=result.levelId-1
      if(passed(result.score,slot) && result.score>(proofs[slot]?.score??0)) {
        proofs[slot]={id:result.id,taps:taps.slice(),created:Date.now(),score:result.score}
        try { sessionStorage.setItem(proofKey,JSON.stringify(proofs)) } catch {}
      }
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
  window.addEventListener('online',()=>{ if(owner && (returning.length || pending.length)) void enqueue(flush) })
  window.addEventListener('storage',e=>{
    if(owner || (e.key && !e.key.startsWith('beatfirst-studio-v2/'))) return
    readGuest()
    onChange(bests())
    render()
  })
  return {
    bests, save, refresh,
    needsChoice:()=>isNewPlayer() && preference===undefined && !pending.length,
    chooseVisibility(listed:boolean) {
      preference=listed
      void enqueue(flush)
    },
    owner:()=>owner,
    nickname:()=>snapshot?.profile?.displayName,
    challengeLogin:async(id:string)=>{ await auth(true,id); return redirecting },
    signedIn:()=>!!owner,
    canSavePass:()=>transferable().length===guestLimit() && connected && !owner,
    hasFirstProof:()=>!!proofs[0] && passed(proofs[0].score,0),
    needsRefresh:()=>performance.now()>=refreshAt,
    checkSession,
    async continueWithGoogle() {
      if(!transferable().length || !connected || owner || redirecting) return
      await tail
      await auth(true)
      if(!redirecting && !dialog.open) {
        render()
        dialog.showModal()
      }
    },
    open(level:number) {
      selected=level
      panel.select(0)
      render()
      dialog.showModal()
      void refresh()
    },
  }
}
