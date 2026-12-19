// A browser estimate, never a fingerprint. One tab session survives OAuth.
const browserKey='beatfirst-studio-v2/browser'
const sessionKey='beatfirst-studio-v2/session'
let browser='', session='', last=0
function ids() {
  const now=Date.now()
  try {
    browser ||= localStorage.getItem(browserKey) || crypto.randomUUID()
    localStorage.setItem(browserKey,browser)
    if(!session) {
      const stored=JSON.parse(sessionStorage.getItem(sessionKey) || 'null')
      session=stored?.session
      last=stored?.last
    }
  } catch { /* In memory only */ }
  browser ||= crypto.randomUUID()
  if(!session || !(now-last>=0 && now-last<1800000)) session=crypto.randomUUID()
  last=now
  try { sessionStorage.setItem(sessionKey,JSON.stringify({session,last})) } catch {}
  return {browser,session}
}
type Play={id:string,level:number,browser:string,session:string}
let current:Play|null=null
function send(play:Play,event:string,ms=0,score:number|null=null) {
  void fetch('/api/beatfirst/studio/activity',{method:'POST',keepalive:true,credentials:'same-origin',
    headers:{'Content-Type':'application/json'},body:JSON.stringify({...play,event,ms,score})}).catch(()=>{})
}
export function startPlay(level:number) {
  try {
    current={...ids(),level,id:crypto.randomUUID()}
    send(current,'start')
  } catch { /* Metrics never block audio or progress. */ }
}
export function endPlay(ms:number,score:number|null=null) {
  const play=current
  current=null
  if(play) send(play,'end',Math.max(0,Math.round(ms)),score)
  return play?.id
}
export function signedIn() {
  try { send({...ids(),level:0,id:crypto.randomUUID()},'signin') } catch {}
}
