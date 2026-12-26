'use client'
import {useState} from 'react'
import s from './website.module.css'

type Cell=string|number
export function duration(n:number){
  const seconds=Math.round(n)
  return (seconds>=3600?Math.floor(seconds/3600)+'h ':'')+(seconds>=60?Math.floor(seconds/60)%60+'m ':'')+(seconds<3600?seconds%60+'s':'')
}
function show(v:Cell,format:string){
  if(typeof v==='string')return v
  if(format==='time')return duration(v)
  if(format==='pct')return (100*v).toFixed(1)+'%'
  if(format==='money')return v.toLocaleString('en-US',{style:'currency',currency:'USD'})
  return v.toLocaleString('en-US',{maximumFractionDigits:1})
}
export default function Table({headers,rows,formats=[],sort=1}:{headers:string[];rows:Cell[][];formats?:string[];sort?:number}){
  const [key,set]=useState(sort)
  const [asc,toggle]=useState(false)
  const [filter,find]=useState('')
  const [expanded,more]=useState(false)
  const matches=rows.filter(row=>String(row[0]).toLowerCase().includes(filter.toLowerCase())).sort((a,b)=>{
    const x=a[key],y=b[key]
    if(x==='—'||y==='—')return Number(x==='—')-Number(y==='—')
    return (asc?1:-1)*(typeof x==='number'&&typeof y==='number'?x-y:String(x).localeCompare(String(y)))
  })
  if(!rows.length)return <p>No matching data reported.</p>
  return <>
    {rows.length>8&&<input className={s.search} type="search" aria-label={'Filter by '+headers[0]} placeholder={'Find '+headers[0].toLowerCase()} value={filter} onChange={e=>find(e.target.value)}/>}
    <div className={s.scroll} tabIndex={0} role="region" aria-label={headers[0]+' results'}>
      <table><thead><tr>{headers.map((h,i)=><th key={h} aria-sort={key===i?asc?'ascending':'descending':'none'}>
        <button onClick={()=>{set(i);toggle(key===i?!asc:i===0)}}>{h}{i===key?asc?' ↑':' ↓':''}</button>
      </th>)}</tr></thead><tbody>
        {matches.slice(0,expanded?500:8).map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j}>{show(v,formats[j])}</td>)}</tr>)}
      </tbody></table>
    </div>
    {matches.length>8&&<button className={s.more} onClick={()=>more(!expanded)}>{expanded?'Show fewer':'Show '+Math.min(500,matches.length)+' rows'}</button>}
    {!matches.length&&<p>No results for this filter.</p>}
  </>
}
