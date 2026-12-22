import type { MatchView } from '../src/lib/beatfirst-duels'
import { eventKey } from './notification-state'
import { lessons } from './lessons'
import { assets } from './assets'

// Strip invitation identifiers before the normal page view is recorded.
function readLink(){
  const url=new URL(location.href)
  const id=url.searchParams.get('challenge') || new URLSearchParams(url.hash.slice(1)).get('challenge')
  if(!id)return ''
  url.searchParams.delete('challenge')
  url.hash=''
  history.replaceState(history.state,'',url)
  return id==='new'||/^[a-f0-9-]{36}$/i.test(id)?id:''
}
const invitation=readLink()
const label=(n:number)=>n===1?'Single match':'Best of '+n
function el<K extends keyof HTMLElementTagNameMap>(tag:K,text='',cls=''){
  const node=document.createElement(tag)
  node.textContent=text
  node.className=cls
  return node
}
function button(title:string,act:()=>void,cls=''){
  const node=el('button',title,cls)
  node.type='button'
  node.onclick=act
  return node
}
function track(n:number){
  const lesson=lessons[n-1]
  const tile=el('div','','duelTrack')
  const cover=el('img')
  cover.alt=''
  cover.src=assets+'cover-'+lesson.sourceIndex+'.webp'
  const names=el('span')
  names.append(el('small','Level '+n+' · '+lesson.bpm+' BPM'),el('b',lesson.title))
  tile.append(cover,names)
  return tile
}
type Result={match?:MatchView,matches?:MatchView[],emailEnabled?:boolean,error?:string}
export function createChallenges(opts:{
  owner:()=>string|null, signIn:(id:string)=>void, play:(match:MatchView)=>void,
  current:()=>number, changed:()=>void
}){
  const modal=document.querySelector<HTMLDialogElement>('#matchPanel')!
  const body=document.querySelector('#matchBody')!
  const title=document.querySelector('#matchTitle')!
  const error=document.querySelector('#matchError')!
  let busy=false,level=1,format=1,address='',enabled=false
  let pending:{id:string,token:string,taps:number[]}|null=null
  let displayed:MatchView|null=null
  let generation=0
  const close=document.querySelector<HTMLButtonElement>('#closeMatch')!
  close.onclick=()=>modal.close()
  modal.onclose=()=>{generation++;busy=false;address=''}
  function show(heading:string,...items:HTMLElement[]){
    displayed=null
    title.textContent=heading
    error.textContent=''
    body.replaceChildren(...items)
    if(!modal.open)modal.showModal()
    modal.scrollTop=0
  }
  async function send(data:Record<string,unknown>,done:(res:Result)=>void){
    if(busy)return
    busy=true
    const current=generation
    error.textContent='One moment…'
    const ctrl=new AbortController()
    const timeout=setTimeout(()=>ctrl.abort(),15000)
    try {
      const r=await fetch('/api/beatfirst/studio/challenge',{
        method:'POST',credentials:'same-origin',cache:'no-store',signal:ctrl.signal,
        headers:{'Content-Type':'application/json','x-beatfirst-owner':opts.owner()??''},
        body:JSON.stringify(data)
      })
      const res:Result=await r.json()
      if(current!==generation)return
      error.textContent=''
      if(!r.ok)error.textContent=res.error||'Please try again.'
      else done(res)
    }catch{
      if(current===generation)error.textContent='Couldn’t confirm the update. Check your matches and try again.'
    }finally{
      clearTimeout(timeout)
      if(current===generation)busy=false
      if(data.action!=='list' && data.action!=='view')opts.changed()
    }
  }
  function submit(){
    if(!pending)return
    show('Saving your round',el('p','Your regular scores and level progress stay separate.'),button('Retry save',submit),button('My matches',list))
    void send({action:'submit',...pending},r=>{pending=null;detail(r.match!)})
  }
  function detail(m:MatchView){
    const action=(a:string)=>void send({action:a,id:m.id},r=>detail(r.match!))
    const score=el('div','','duelScore')
    const target=Math.ceil(m.format/2)
    const won=m.wins===target
    for(const [name,n] of [['You',m.wins],[m.friend,m.losses]] as const){
      const box=el('div')
      box.append(el('small',name),el('strong',String(n)))
      score.append(box)
    }
    const parts:HTMLElement[]=[track(m.level),el('p',label(m.format)+' · First to '+target+(target===1?' win':' wins'))]
    if(m.status==='invited'){
      parts.push(el('p',m.host?'Waiting for your friend to accept. Come back to My matches to play your round.':
        m.friend+' challenged you. You’ll play as '+m.you+'. You can play at different times. Each round stays hidden until both players finish. Tied rounds are replayed.'))
      if(!m.host)parts.push(button('Accept challenge',()=>action('accept'),'gold'))
      parts.push(button(m.host?'Cancel challenge':'Decline',()=>action(m.host?'cancel':'decline')))
    }else if(m.status==='declined'||m.status==='cancelled'){
      parts.push(el('p','Challenge '+m.status+'.'))
    }else{
      parts.push(score)
      if(m.last){
        const [a,b]=m.last
        parts.push(el('p',(a===b?'Tie. Replay this round.':a>b?'You won the round!':m.friend+' won the round.')+' You '+a+' · '+m.friend+' '+b,'lastRound'))
      }
      if(m.status==='finished'){
        parts.push(el('p','♛ '+(won?'You won!':m.friend+' won!'),'matchWinner'))
      }else if(m.submitted){
        parts.push(el('p','Round saved. Both scores will appear here when '+m.friend+' finishes.'),button('Check result',()=>action('view'),'gold'))
      }else if(pending?.id===m.id && pending.token===m.token){
        parts.push(button('Retry save',submit,'gold'))
      }else{
        parts.push(button('Play round '+m.round,()=>{if(!busy){modal.close();opts.play(m)}},'gold'))
      }
    }
    parts.push(button('My matches',list))
    show('You vs. '+m.friend,...parts)
    displayed=m
  }
  function choose(){
    const tiles=el('div','','challengeTiles')
    tiles.setAttribute('role','group')
    tiles.setAttribute('aria-label','Challenge levels')
    const cards=lessons.map((_,i)=>{
      const tile=button('',()=>{level=i+1;form()})
      tile.setAttribute('aria-pressed',String(level===i+1))
      tile.append(track(i+1))
      tiles.append(tile)
      return tile
    })
    const controls=el('div','','levelControls')
    const range=el('span')
    const back=button('Back',form)
    function layout(){
      const columns=cards[1]?.offsetTop===cards[0].offsetTop?2:1
      const stride=(cards[columns]?.offsetTop??tiles.clientHeight)-cards[0].offsetTop
      const rows=Math.max(1,Math.round(tiles.clientHeight/stride))
      const first=Math.round(tiles.scrollTop/stride)
      return {columns,stride,rows,first}
    }
    function scroll(direction:number){
      const {first,rows,stride}=layout()
      tiles.scrollTo({top:(first+direction*rows)*stride,
        behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
    }
    function arrow(direction:number){
      const control=button('',()=>scroll(direction))
      control.setAttribute('aria-label',direction<0?'Previous levels':'Next levels')
      control.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg>'
      return control
    }
    const up=arrow(-1),down=arrow(1)
    controls.append(back,range,up,down)
    show('Choose a level',tiles,controls)
    function update(){
      if(!tiles.clientHeight)return
      const {columns,first,rows}=layout()
      const start=first*columns+1,end=Math.min(cards.length,(first+rows)*columns)
      const label=start+'–'+end+' of '+cards.length
      if(range.textContent!==label)range.textContent=label
      up.disabled=tiles.scrollTop<=1
      down.disabled=tiles.scrollTop+tiles.clientHeight>=tiles.scrollHeight-1
    }
    tiles.onscroll=update
    tiles.onkeydown=e=>{
      const i=cards.indexOf(e.target as HTMLButtonElement)
      const {columns,rows}=layout()
      const targets:Record<string,number>={ArrowDown:i+columns,ArrowUp:i-columns,ArrowRight:i+1,ArrowLeft:i-1,
        PageDown:i+columns*rows,PageUp:i-columns*rows,Home:0,End:cards.length-1}
      if(i<0 || !Object.hasOwn(targets,e.key))return
      e.preventDefault()
      cards[Math.max(0,Math.min(cards.length-1,targets[e.key]))].focus()
    }
    function reveal(){
      const {columns,rows,stride}=layout()
      tiles.scrollTop=Math.floor((level-1)/(columns*rows))*rows*stride
      update()
    }
    cards[level-1].focus({preventScroll:true})
    reveal()
    const observer=new ResizeObserver(()=>{
      if(!tiles.isConnected || !modal.open)observer.disconnect()
      else reveal()
    })
    observer.observe(tiles)
  }
  function form(){
    const pick=button('',choose,'chooseMatch')
    pick.append(track(level),el('span','Change ›'))
    const choices=el('div','','series')
    for(const n of [1,3,5]){
      const b=button(label(n),()=>{
        format=n
        for(const node of choices.children)node.setAttribute('aria-pressed',String(node===b))
      })
      b.setAttribute('aria-pressed',String(n===format))
      choices.append(b)
    }
    const input=el('input')
    input.type='email'
    input.required=true
    input.autocomplete='off'
    input.placeholder='friend@gmail.com'
    input.value=address
    input.oninput=()=>{address=input.value}
    const field=el('label','Friend’s Gmail')
    field.append(input)
    const review=button('Review challenge',()=>{
      address=input.value.trim().toLowerCase()
      if(!input.reportValidity())return
      if(!/^[a-z0-9]+(?:\.[a-z0-9]+)*@gmail\.com$/.test(address)){error.textContent='Enter one Gmail address.';input.focus();return}
      const id=crypto.randomUUID()
      const confirm=button('Send challenge',()=>void send({action:'create',id,level,format,email:address},r=>{
        address=''
        detail(r.match!)
      }),'gold')
      confirm.disabled=!enabled
      show('Review challenge',track(level),el('b',label(format)),el('p','One email to '+address),
        el('p','Your friend will see your public nickname or a random alias. Both of you play fresh rounds after they accept.'),
        ...(enabled?[]:[el('p','Email delivery is off in this build.')]),confirm,button('Back',form))
    },'gold')
    show('Challenge a friend',pick,choices,field,el('p','Play on your own time. Each round stays hidden until both players finish. Replay ties. No change to your Top 10 or level progress.'),review,button('My matches',list))
  }
  function list(){
    if(busy)return
    show('My matches',el('p','Checking your challenges…'))
    void send({action:'list'},r=>{
      enabled=!!r.emailEnabled
      const items=(r.matches??[]).map(m=>{
        const status=m.status==='active'?(m.submitted?'Waiting':'Your turn'):m.status==='invited'?(m.host?'Invited':'Accept?'):m.status
        const row=button('',()=>detail(m),'matchRow')
        row.append(el('span',m.friend+' · Level '+m.level),el('small',status))
        return row
      })
      show('My matches',button('Challenge a friend',form,'gold'),...(items.length?items:[el('p','You have no matches yet.')]),button('Refresh',list))
    })
  }
  function open(id='new'){
    level=opts.current()
    if(!opts.owner()){
      show('Challenge a friend',el('p','Sign in with Google to '+(id==='new'?'start a private match.':'open this invitation. Use the Gmail account your friend invited.')),
        button('Sign in with Google',()=>opts.signIn(id),'gold'))
      return
    }
    if(pending){submit();return}
    if(id!=='new'){
      show('Your challenge',button('My matches',list))
      void send({action:'view',id},r=>detail(r.match!))
    }else{
      show('Challenge a friend',button('My matches',list))
      void send({action:'list'},r=>{enabled=!!r.emailEnabled;form()})
    }
  }
  return {
    sync(matches:MatchView[]){
      if(!modal.open||!displayed||pending||busy)return
      const current=matches.find(m=>m.id===displayed!.id)
      if(current && eventKey(current)!==eventKey(displayed))detail(current)
    },
    open,invitation,isOpen:()=>modal.open,
    finish(m:MatchView,taps:number[]){
      pending={id:m.id,token:m.token!,taps:taps.slice()}
      submit()
    }
  }
}
