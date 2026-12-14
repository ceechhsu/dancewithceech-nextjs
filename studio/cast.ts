import { COLUMNS, ROUND_BEATS } from './round'
import { avatars, drawAvatar, drawPortrait } from './renderer'
import { type Choreography, type Move, groove, loadMoves, repeatedPose, sample } from './motion'

export const dancerKey='beatfirst-studio-v2/dancer-1'
type Dancer=typeof avatars[number]
function savedDancer() {
  try {
    const stored=localStorage.getItem(dancerKey)
    return avatars.find(a=>a.id===stored)??avatars[0]
  } catch { return avatars[0] }
}

function face(canvas:HTMLCanvasElement,id:string) {
  const ctx=canvas.getContext('2d')!
  ctx.clearRect(0,0,canvas.width,canvas.height)
  drawPortrait(ctx,id,canvas.width,canvas.height)
}

export function createCast(canvas:HTMLCanvasElement) {
  const ctx=canvas.getContext('2d')!
  const picker=document.getElementById('avatarPicker') as HTMLDialogElement
  const opener=document.getElementById('chooseAvatar') as HTMLButtonElement
  const icon=document.getElementById('avatarIcon') as HTMLCanvasElement
  const grid=document.getElementById('avatarGrid')!
  const options:HTMLButtonElement[]=[]
  let motions:Choreography
  let selected:Dancer=savedDancer()
  let key:Move='two-step', title='Two-Step'
  let previous=''
  let repeat=false

  function draw(frame:number,phase?:number) {
    if (!motions) return
    const token=`${selected.id}/${key}/${frame}/${phase??''}`
    if (token===previous) return
    const base=(repeat?repeatedPose:sample)(motions[key],frame)
    const pose=phase===undefined?base:groove(base,phase)
    ctx.clearRect(0,0,canvas.width,canvas.height)
    const gestureBeat=key==='twirl-and-lock' ? (frame/COLUMNS)%ROUND_BEATS : undefined
    drawAvatar(ctx,selected.id,pose,canvas.width,canvas.height,key,gestureBeat)
    previous=token
  }
  function idle(phase?:number) {
    // Use a planted stance between rounds and after a miss.
    draw(key==='leo-walk'?4:0,phase)
  }
  function label() {
    canvas.dataset.avatar=selected.id
    canvas.dataset.move=key
    canvas.setAttribute('aria-label',`${selected.name} performing Ceech’s ${title}`)
  }
  function selectMove(move:Move,name:string,endurance=false) {
    repeat=endurance
    key=move
    title=name
    document.body.dataset.move=move
    document.getElementById('move')!.textContent=name
    label()
    idle()
  }
  function apply(dancer:Dancer) {
    selected=dancer
    label()
    face(icon,selected.id)
    opener.style.setProperty('--accent',selected.accent)
    opener.setAttribute('aria-label',`Choose dancer. Current dancer, ${selected.name}, ${selected.era} ${selected.presentation}`)
    for (const button of options) button.setAttribute('aria-pressed',String(button.dataset.avatar===selected.id))
    idle()
  }
  for (const era of ['70s','80s','90s']) {
    const group=document.createElement('div')
    group.className='decade'
    group.dataset.era=era
    const header=document.createElement('h3')
    header.textContent='’'+era
    group.append(header)
    for (const dancer of avatars.filter(a=>a.era===era)) {
      const button=document.createElement('button')
      button.type='button'
      button.dataset.avatar=dancer.id
      button.style.setProperty('--accent',dancer.accent)
      button.setAttribute('aria-label',`${dancer.name}, ${dancer.era} ${dancer.presentation}`)
      button.innerHTML=`<span class="portrait"><canvas width="272" height="272" aria-hidden="true"></canvas></span><strong>${dancer.name}</strong><svg aria-hidden="true"><use href="#check"/></svg>`
      face(button.querySelector('canvas')!,dancer.id)
      button.addEventListener('click',()=>{
        apply(dancer)
        try { localStorage.setItem(dancerKey,dancer.id) } catch { /* Retain the choice in this tab. */ }
        picker.close()
        document.getElementById('play')!.focus({preventScroll:true})
      })
      options.push(button)
      group.append(button)
    }
    grid.append(group)
  }
  opener.addEventListener('click',()=>{
    picker.showModal()
    options.find(b=>b.dataset.avatar===selected.id)?.focus({preventScroll:true})
  })
  document.getElementById('closePicker')!.addEventListener('click',()=>picker.close())
  picker.addEventListener('click',event=>{
    if(event.target!==picker) return
    const rect=picker.getBoundingClientRect()
    if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) picker.close()
  })

  return {
    picker, draw, idle, selectMove,
    async load() {
      motions=await loadMoves()
      apply(selected)
      opener.disabled=false
    },
  }
}
