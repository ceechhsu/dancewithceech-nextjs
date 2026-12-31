'use client'

import { useRef, useState, type PointerEvent } from 'react'
import { Maximize, Minus, Plus } from 'lucide-react'
import s from './WorldMap.module.css'
// Public-domain Natural Earth 1:50m Admin 0 map units, simplified in Robinson projection.
// https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_map_units.geojson
import world from './world.json'

type Country = {code:string; name:string; players:number; guests:number; accounts:number; avg:number}
type Props = {countries:Country[]; selected:string; onSelect:(code:string)=>void}
const outlines = new Map(world.shapes.map(shape => [shape.code, shape]))
const land = world.shapes.map(shape => shape.d).join('')
const width = 1440, height = 750
const initial = {x:width/2, y:height/2, zoom:1}
const clamp = (n:number, low:number, high:number) => Math.max(low, Math.min(high, n))

function view(x:number, y:number, zoom:number) {
  const w = width/(2*zoom), h = height/(2*zoom)
  return {x:clamp(x,w,width-w), y:clamp(y,h,height-h), zoom}
}

export default function WorldMap({countries, selected, onSelect}:Props) {
  const [{x,y,zoom}, move] = useState(initial)
  const [hover, highlight] = useState('')
  const drag = useRef<{id:number; x:number; y:number; cx:number; cy:number} | null>(null)
  const peak = Math.max(1,...countries.map(row => row.players))
  const active = countries.find(row => row.code === (hover || selected))
  const point = active && outlines.get(active.code)
  const left = point && 50 + 100*(point.x-x)*zoom/width
  const top = point && 50 + 100*(point.y-y)*zoom/height

  function pan(e:PointerEvent<SVGSVGElement>) {
    const start = drag.current
    if (!start || start.id !== e.pointerId) return
    const dx = e.clientX-start.cx, dy = e.clientY-start.cy
    if (Math.hypot(dx,dy)<5) return
    // Capture only after movement so taps on a zoomed country still select it.
    e.currentTarget.setPointerCapture(e.pointerId)
    const ratio = width / e.currentTarget.getBoundingClientRect().width / zoom
    highlight('')
    move(view(start.x-dx*ratio,start.y-dy*ratio,zoom))
  }

  return <div className={s.map} role="group" aria-label="Player map by country">
    <div className={s.plot}>
      <svg role="group" aria-label="Select a country to filter" viewBox={`${x-width/(2*zoom)} ${y-height/(2*zoom)} ${width/zoom} ${height/zoom}`}
        data-zoomed={zoom>1} onPointerDown={e=>{
          if (zoom>1 && e.isPrimary && e.button===0) drag.current = {id:e.pointerId,x,y,cx:e.clientX,cy:e.clientY}
        }} onPointerMove={pan} onPointerUp={()=>{drag.current=null}} onPointerCancel={()=>{drag.current=null}}
        onPointerLeave={()=>{drag.current=null; highlight('')}}>
        <path d={world.grid} fill="none" stroke="#ffffff0d" vectorEffect="non-scaling-stroke"/>
        <path d={land} fill="#353f43" stroke="#11181c" strokeWidth=".6" vectorEffect="non-scaling-stroke"/>
        {countries.map(row=>{
          const shape = outlines.get(row.code)
          if (!shape || !row.players) return null
          const chosen = selected===row.code
          const activate = () => onSelect(chosen?'':row.code)
          const label = `${row.name}, ${row.players} ${row.players===1?'player':'players'}, ${row.guests} guest${row.guests===1?'':'s'}, ${row.accounts} signed in`
          return <g key={row.code} className={s.country} tabIndex={0} role="button" aria-label={label}
            aria-pressed={chosen} onClick={activate}
            onPointerEnter={e=>{if(e.pointerType==='mouse' && !drag.current) highlight(row.code)}}
            onPointerLeave={()=>highlight('')} onBlur={()=>highlight('')}
            onFocus={e=>{
              if (!e.currentTarget.matches(':focus-visible')) return
              highlight(row.code)
              if (zoom>1) move(view(shape.x,shape.y,zoom))
            }}
            onKeyDown={e=>{
              if (e.key==='Enter' || e.key===' ') {e.preventDefault(); if(!e.repeat) activate()}
              if (e.key==='Escape') highlight('')
            }}>
            {shape.d && <path d={shape.d} fillOpacity={chosen?1:.32+.68*Math.sqrt(row.players/peak)}
              stroke="#14292b" strokeWidth=".65" vectorEffect="non-scaling-stroke"/>}
            <circle cx={shape.x} cy={shape.y} r={15/zoom} fill="transparent" stroke="transparent" strokeWidth="10" vectorEffect="non-scaling-stroke"/>
            <circle cx={shape.x} cy={shape.y} r={(chosen?12:9)/zoom} stroke="#10191a" strokeWidth="1.3"
              vectorEffect="non-scaling-stroke"/>
            <circle cx={shape.x} cy={shape.y} r={3.5/zoom} fill="#0b2323"/>
          </g>
        })}
      </svg>
      {active && left!=null && top!=null && left>=0 && left<=100 && top>=0 && top<=100 &&
        <div className={s.tip} role="tooltip" style={{left:`clamp(94px, ${left}%, 100% - 94px)`,top:`${top}%`}} data-above={top>=50}>
          <b>{active.name}</b> · <span>{active.players} {active.players===1?'player':'players'}</span>
          <div>{active.guests} guest{active.guests===1?'':'s'} · {active.accounts} signed in</div>
        </div>}
    </div>
    {!!countries.length && <div className={s.tools}>
      <div className={s.scale}>
        {peak>1 ? <>1 <span/> {peak.toLocaleString('en-US')} players</> : <><span className={s.dot}/> Players</>}
      </div>
      <div>
        <button type="button" aria-label="Zoom out" disabled={zoom===1} onClick={()=>move(view(x,y,zoom/2))}><Minus size={16}/></button>
        <button type="button" aria-label="Zoom in" disabled={zoom===8} onClick={()=>{
          const focus = outlines.get(selected)
          move(view(focus?.x??x,focus?.y??y,zoom*2))
        }}><Plus size={16}/></button>
        <button type="button" aria-label="Reset map view" disabled={zoom===1} onClick={()=>move(initial)}><Maximize size={15}/></button>
      </div>
    </div>}
  </div>
}
