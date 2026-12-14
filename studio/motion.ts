import { assets } from './assets'
import { COLUMNS, ROUND_BEATS } from './round'

export type Move = 'two-step' | 'roger-rabbit' | 'running-man' | 'twirl-and-lock' | 'leo-walk' | 'skeeter-to-scooby'
type Pose = readonly (readonly number[])[]
export type Film = readonly Pose[]
export type Choreography = Record<Move,Film>

export function isMotion(value:unknown):value is Film {
  return Array.isArray(value) && value.length === COLUMNS * ROUND_BEATS &&
    value.every(frame=>Array.isArray(frame) && frame.length === 17 &&
      frame.every(point=>Array.isArray(point) && point.length === 3 && point.every(Number.isFinite)))
}

export async function loadMoves():Promise<Choreography> {
  const controller = new AbortController()
  const timeout = setTimeout(()=>controller.abort(),15000)
  try {
    const response = await fetch(assets+'choreography.json',{signal:controller.signal})
    if (!response.ok) throw new Error('Motion unavailable')
    const moves = await response.json()
    for (const id of ['two-step','roger-rabbit','running-man','twirl-and-lock','leo-walk','skeeter-to-scooby']) {
      if (!isMotion(moves[id])) throw new Error('Incomplete move '+id)
    }
    // A slight turn of the frontal view separates the front and back foot.
    moves['running-man']=moves['running-man'].map((pose:Pose)=>pose.map(([x,y,z])=>[x+.32*z,y,z]))
    return moves
  } finally {
    clearTimeout(timeout)
  }
}

// Interpolate joint positions against song time, never rAF ticks. The last
// pose is held at the finish, including moves that turn away from the camera.
export function sample(clip:Film,frame:number):Pose {
  const t=Math.min(clip.length-1,Math.max(0,frame))
  const i=Math.floor(t), f=t-i
  if (!f) return clip[i]
  const next=clip[i+1]
  return clip[i].map((joint,j)=>joint.map((v,k)=>v+(next[j][k]-v)*f))
}

// Preserve each original eight-count. At the single seam between two
// performances, finish the last half-step back on the opening position.
export function repeatedPose(clip:Film,frame:number):Pose {
  const remaining=clip.length-frame
  if(remaining<=0) return sample(clip,frame-clip.length)
  const current=sample(clip,frame)
  if(remaining>=COLUMNS/2) return current
  const t=1-remaining/(COLUMNS/2)
  const mix=t*t*(3-2*t)
  return current.map((joint,j)=>joint.map((v,k)=>v+(clip[0][j][k]-v)*mix))
}

// A small weight shift for the count-in or a missed accent. Keep both
// feet on the original marks, bending from the knees instead of sliding.
export function groove(base:Pose,phase:number):Pose {
  const bend=(1+Math.cos(2*Math.PI*phase))*.5
  return base.map(([x,y,z],i)=>{
    if(i>=11) return [x,y,z]
    if(i>=9) return [x+(i===9?1:-1)*bend*.009,y+bend*.005,z-bend*.011]
    return [x,y+.014*bend,z]
  })
}
