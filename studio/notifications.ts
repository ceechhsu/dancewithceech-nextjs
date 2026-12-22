import type { MatchView } from '../src/lib/beatfirst-duels'
import { lessons } from './lessons'
import { eventKey, notification } from './notification-state'

const icons:Record<string,string>={
 bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12q2 3 4 0"/>',
 x:'<path d="m6 6 12 12M6 18 18 6"/>',
 go:'<path d="m9 6 6 6-6 6"/>',
 back:'<path d="m15 6-6 6 6 6"/>',
 tick:'<path d="m4 12 5 5L20 6"/>',
 trophy:'<path d="M6.5 4h11v4c0 5-2.2 8-5.5 8s-5.5-3-5.5-8zM6 6H2q0 6 6 6m10-6h4q0 6-6 6m-4 4v4m-4 1h8"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 rhythm:'<path d="M3 10v4m4-8v12m5-16v20m5-15v10m4-7v4"/>',
 play:'<path fill="currentColor" stroke="none" d="M5 4q0-2.8 2.6-1.5l13 8q2 1.5 0 3l-13 8q-2.6 1.3-2.6-1.5z"/>',
 send:'<path d="m3 10 18-7-7 18-3-8zM11 13 21 3"/>',
}

const icon=(name:string)=>'<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[name]+'</svg>'
function escapeText(value:string) {
  return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")
}
function ago(at?:string) {
  if(!at)return ''
  const min=Math.floor((Date.now()-Date.parse(at))/60000)
  return min<1?'Just now':min<60?min+' min ago':min<1440?Math.floor(min/60)+'h ago':Math.floor(min/1440)+'d ago'
}
const cover=(index:number)=>'<img src="/beatfirst-v2/cover-'+index+'.webp" alt="">'
const action=(key:string,label:string,style='outline',glyph='')=>
  '<button type="button" class="bf-act '+style+'" data-bf="'+key+'">'+(glyph?icon(glyph):'')+label+'</button>'

function card(m:MatchView,confirm:boolean) {
  const lesson=lessons[m.level-1]
  const format=m.format===1?'Single match':'Best of '+m.format
  const info=notification(m)
  let {title,detail}=info
  let buttons='',result=''
  if(m.status==='invited'){
    if(confirm){
      title=m.host?'Cancel challenge?':'Decline challenge?'
      detail='This closes the invitation for both players.'
      buttons=action('confirm',m.host?'Yes, cancel':'Yes, decline','danger')+action('back','Go back')
    }else{
      if(!m.host)buttons=action('accept','Accept challenge','gold','tick')
      buttons+=action('ask',m.host?'Cancel challenge':'Decline')
    }
  }else if(m.status==='active'){
    buttons=m.submitted?action('view','View match'):action('view','Play Level '+m.level,'gold','play')
  }else if(m.status==='finished' && m.last){
    const [a,b]=m.format===1?m.last:[m.wins,m.losses]
    result='<div class="bf-scores"><div>You<strong>'+a+'</strong></div><i>vs</i><div>'+escapeText(m.friend)+'<strong>'+b+'</strong></div></div>'
  }
  return `<div class="bf-main">
    <div class="bf-over"><span>${icon(info.icon)}${m.status==='finished'?'Match result':'BeatFirst challenge'}</span><time>${ago(m.updatedAt)}</time></div>
    <h3>${escapeText(title)}</h3>
    <div class="bf-track"><span class="bf-art" aria-hidden="true"><i></i>${cover(lesson.sourceIndex)}</span>
    <div><strong>Level ${m.level} <i>·</i> ${escapeText(lesson.title)}</strong>
    <small>${format} <i>·</i> ${lesson.bpm} BPM <i>·</i> ${lesson.beats} beats</small></div></div>
    ${result}${detail?'<p>'+escapeText(detail)+'</p>':''}
    ${buttons?'<div class="bf-actions">'+buttons+'</div>':''}</div>`
}
function row(m:MatchView,unread:boolean) {
  const n=notification(m)
  return `<button type="button" class="bf-item" data-bf="select" data-id="${escapeText(m.id)}" data-unread="${unread}">
    <span class="bf-medal">${icon(n.icon)}</span><span><b>${escapeText(n.title)} · Level ${m.level}</b>
    <small>${escapeText(m.friend)} · ${m.format===1?'Single match':'Best of '+m.format} · ${ago(m.updatedAt)}</small></span>${icon('go')}</button>`
}

type Options={
  open:(id:string)=>void
  onUpdate?:(matches:MatchView[])=>void
  paused?:()=>boolean
}
export function mountNotifications(root:HTMLElement, owner:string, opts:Options) {
  root.innerHTML=`<button id="bf-bell" type="button" aria-label="Challenge notifications" aria-expanded="false" aria-controls="bf-tray">
    ${icon('bell')}<span class="bf-count" hidden></span></button><span class="bf-announce" role="status"></span>`
  const bell=root.querySelector('button')!
  const badge=root.querySelector<HTMLElement>('.bf-count')!
  const announce=root.querySelector('.bf-announce')!
  const tray=document.createElement('section')
  tray.id='bf-tray'
  tray.setAttribute('aria-label','Challenge notifications')
  const native=typeof tray.showPopover==='function'
  if(native){
    tray.setAttribute('popover','auto')
    bell.popoverTargetElement=tray
  }
  else tray.hidden=true
  document.body.append(tray)

  const key='beatfirst-notifications/v1/'+owner
  let seen=new Set<string>()
  function loadRead(){
    try {
      const values=JSON.parse(localStorage.getItem(key)??'[]')
      if(Array.isArray(values))seen=new Set(values.slice(-60))
    }catch{/* Browser storage is optional. */}
  }
  loadRead()
  let matches:MatchView[]=[],selected='',confirm='',list=false
  let ready=false,disposed=false,busy=false,error='',queued=false
  let request:AbortController|null=null
  const isOpen=()=>native?tray.matches(':popover-open'):!tray.hidden
  const unread=(m:MatchView)=>!seen.has(eventKey(m))
  const primary=()=>matches.find(m=>m.id===selected)??matches.find(unread)??matches[0]
  function badgeCount(){
    const n=matches.filter(unread).length
    const increased=n>Number(badge.textContent)
    badge.textContent=String(n)
    badge.hidden=!n
    bell.setAttribute('aria-label','Challenge notifications'+(n?', '+n+' unread':''))
    if(increased && !isOpen()){
      bell.classList.remove('ring')
      void bell.offsetWidth
      bell.classList.add('ring')
      announce.textContent=n+' unread BeatFirst challenge '+(n===1?'update':'updates')
    }
  }
  function read(m:MatchView){
    if(!unread(m))return
    seen.add(eventKey(m))
    try{localStorage.setItem(key,JSON.stringify([...seen].slice(-60)))}catch{/* In-memory only. */}
    badgeCount()
  }
  function place(){
    const b=bell.getBoundingClientRect()
    const y=Math.max(8,Math.min(b.bottom+13,innerHeight-180))
    const right=innerWidth<520?12:Math.max(16,innerWidth-b.right-46)
    tray.style.setProperty('--y',y+'px')
    tray.style.setProperty('--right',right+'px')
    tray.style.setProperty('--pin',(innerWidth-right-b.left-b.width/2)+'px')
  }
  function render(reset=false) {
    if(!isOpen())return
    const scroll=tray.querySelector('.bf-body')?.scrollTop??0
    const previous=tray.contains(document.activeElement)?(document.activeElement as HTMLElement).dataset.bf:null
    const m=primary()
    const asking=!!m && confirm===eventKey(m)
    if(!asking)confirm=''
    let body=''
    if(error)body='<div class="bf-info bf-error" role="alert">'+escapeText(error)+'</div>'
    if(m){
      if(!list){
        selected=m.id
        read(m)
        body+=card(m,asking)
      }
      const rest=list?matches:matches.filter(x=>x.id!==m.id)
      if(rest.length && !asking){
        if(!list)body+='<div class="bf-earlier">Other challenges</div>'
        body+=rest.map(x=>row(x,unread(x))).join('')
      }
    }else if(!error){
      body=ready?'<p class="bf-info">No challenges yet. Invite a friend to play BeatFirst.</p>':'<p class="bf-info">Checking your challenges…</p>'
    }
    const footer=error?['retry','Try again']:!m?['new','Challenge a friend']:list?['back','Back to notifications']:['list','My matches']
    tray.innerHTML=`<div class="bf-box"><div class="bf-head">
      ${list||asking?'<button aria-label="Back to notifications" data-bf="back">'+icon('back')+'</button>':''}
      <h2>${list?'My matches':'Notifications'}</h2><button aria-label="Close notifications" data-bf="close">${icon('x')}</button></div>
      <div class="bf-body">${body}</div>
      ${asking?'':'<button class="bf-footer" data-bf="'+footer[0]+'">'+footer[1]+icon('go')+'</button>'}</div>`
    if(busy)tray.querySelectorAll<HTMLButtonElement>('button:not([data-bf=close])').forEach(b=>b.disabled=true)
    if(!reset)tray.querySelector('.bf-body')!.scrollTop=scroll
    if(previous||reset){
      const target=previous && !reset ? tray.querySelector<HTMLButtonElement>('[data-bf="'+previous+'"]') : null
      ;(target??tray.querySelector<HTMLButtonElement>('[data-bf=close]'))?.focus({preventScroll:true})
    }
  }

  function close(){
    if(!isOpen())return
    if(native)tray.hidePopover()
    else tray.hidden=true
    bell.setAttribute('aria-expanded','false')
  }
  function show(){
    selected=confirm=''
    list=false
    place()
    if(native)tray.showPopover()
    else tray.hidden=false
    bell.setAttribute('aria-expanded','true')
    render(true)
    refresh()
  }

  // One request at a time. Never retry a mutation on a timeout. A fresh
  // list resolves races with the other player or an action in another tab.
  async function update(action='list', id?:string) {
    if(disposed || busy)return
    const write=action!=='list'
    if(request){
      if(!write){queued=true;return}
      request.abort()
    }
    const ctrl=request=new AbortController()
    const timer=setTimeout(()=>ctrl.abort(),12000)
    busy=write
    if(write)render()
    try{
      const res=await fetch('/api/beatfirst/studio/challenge',{
        credentials:'same-origin',cache:'no-store',method:'POST',signal:ctrl.signal,
        headers:{'Content-Type':'application/json','x-beatfirst-owner':owner},
        body:JSON.stringify({action,id})
      })
      if(disposed || request!==ctrl)return
      if(res.status===401 || res.status===404 && !write || res.status===409 && !write){
        destroy()
        return
      }
      const data=await res.json()
      if(disposed || request!==ctrl)return
      if(!res.ok)throw Error()
      const next:MatchView[]=write?[data.match,...matches.filter(x=>x.id!==id)]:data.matches
      if(!Array.isArray(next)||next.some(m=>!m||!lessons[m.level-1]))throw Error()
      if(!write && queued)return
      const changed=write || !ready || error || next.map(eventKey).join()!==matches.map(eventKey).join()
      matches=next
      ready=true
      error=''
      busy=false
      opts.onUpdate?.(matches)
      if(changed){
        badgeCount()
        render()
      }
    }catch{
      if(disposed||request!==ctrl)return
      busy=false
      error=write?'Couldn’t confirm that change. Checking the match…':'Couldn’t refresh your challenges.'
      render()
    }finally{
      clearTimeout(timer)
      if(request===ctrl){
        request=null
        if(queued||write){queued=false;refresh()}
      }
    }
  }
  function refresh(){
    if(!document.hidden && !opts.paused?.())void update()
  }
  bell.onclick=e=>{
    e.preventDefault()
    if(isOpen())close()
    else show()
  }
  tray.addEventListener('beforetoggle',e=>{
    if((e as ToggleEvent).newState==='closed')bell.setAttribute('aria-expanded','false')
  })
  tray.onclick=e=>{
    const target=(e.target as Element).closest<HTMLButtonElement>('button[data-bf]')
    if(!target)return
    const a=target.dataset.bf
    if(a==='close'){close();bell.focus();return}
    if(busy)return
    if(a==='retry'){refresh();return}
    if(a==='new'){close();opts.open('new');return}
    const m=primary()
    if(!m)return
    if(a==='view'){close();opts.open(m.id);return}
    if(a==='accept' || (a==='confirm' && confirm===eventKey(m))){
      confirm=''
      void update(a==='accept'?'accept':m.host?'cancel':'decline',m.id)
      return
    }
    confirm=a==='ask'?eventKey(m):''
    list=a==='list'
    if(a==='select')selected=target.dataset.id??''
    render(true)
  }
  function storage(e:StorageEvent){
    if(e.key===key){loadRead();badgeCount();render()}
  }
  function outside(e:Event){
    if(!native && !root.contains(e.target as Node) && !tray.contains(e.target as Node))close()
  }
  function escape(e:KeyboardEvent){
    if(!native && isOpen() && e.key==='Escape'){close();bell.focus()}
  }
  function visibility(){
    if(document.hidden)close()
    else refresh()
  }
  const interval=window.setInterval(refresh,15000)
  const lifecycle=new AbortController()
  const options={signal:lifecycle.signal}
  window.addEventListener('resize',place,options)
  window.addEventListener('focus',refresh,options)
  window.addEventListener('online',refresh,options)
  window.addEventListener('storage',storage,options)
  window.addEventListener('pagehide',close,options)
  document.addEventListener('visibilitychange',visibility,options)
  document.addEventListener('pointerdown',outside,options)
  document.addEventListener('keydown',escape,options)
  function destroy(){
    disposed=true
    lifecycle.abort()
    clearInterval(interval)
    request?.abort()
    request=null
    tray.remove()
    root.replaceChildren()
  }
  refresh()
  return {isOpen,refresh,destroy}
}
