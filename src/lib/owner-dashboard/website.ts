import {localDay, shift} from './groove'
export function changeLabel(current:number,prior:number){
  if(current===prior)return 'No change'
  if(!prior)return 'New'
  const difference=(current-prior)*100/prior
  if(Math.abs(difference)<0.1)return difference<0?'Down <0.1%':'Up <0.1%'
  return (difference>0?'+':'')+difference.toLocaleString('en-US',{maximumFractionDigits:1})+'%'
}
export type Params={start?:string;end?:string;days?:string;check?:string}
export function period(p:Params,now:string){
  const today=localDay(now)
  function day(x?:string):x is string{
    return typeof x==='string' && /^\d{4}-\d\d-\d\d$/.test(x) && x>='2020-01-01' && x<=today &&
      Number.isFinite(Date.parse(x)) && shift(x,0)===x
  }
  const end=day(p.end)?p.end:today
  const start=day(p.start)&&p.start<=end?p.start:shift(end,1-(['1','7','30','90'].includes(p.days||'')?Number(p.days):30))
  const length=1+(Date.parse(end)-Date.parse(start))/86400000
  if(length>366)return {...periodDefault(today),invalid:true}
  return {today,start,end,length,before:shift(start,-length),until:shift(start,-1),
    invalid:!!((p.start&&!day(p.start))||(p.end&&!day(p.end))||(p.start&&p.start>end))}
}
function periodDefault(today:string){
  return {today,start:shift(today,-29),end:today,length:30,before:shift(today,-59),until:shift(today,-30)}
}
export type Range=ReturnType<typeof period>
export type Row={dim:string[];values:number[]}
export const profileCampaigns=['google_business_profile','gbp','gmb']
export const listingUrl='https://dancewithceech.com/?utm_source=google&utm_medium=organic&utm_campaign='+profileCampaigns[0]
export const assistants=['ChatGPT','Gemini','Perplexity','Claude','Copilot']
export function source([raw,medium,campaign]:string[]){
  const name=raw.toLowerCase().trim().replace(/^https?:\/\//,'').split('/')[0].replace(/^www\./,'')
  const is=(root:string)=>name===root||name.endsWith('.'+root)
  if(name==='google' && profileCampaigns.includes(campaign?.toLowerCase()))return 'Google Business Profile'
  if(is('chatgpt.com')||is('chat.openai.com')||name==='chatgpt')return 'ChatGPT'
  if(is('gemini.google.com')||name==='gemini')return 'Gemini'
  if(is('perplexity.ai')||name==='perplexity')return 'Perplexity'
  if(is('claude.ai')||name==='claude')return 'Claude'
  if(is('copilot.microsoft.com')||name==='copilot')return 'Copilot'
  if(name==='(direct)')return 'Direct / unknown'
  if(name==='google'&&medium==='organic')return 'Google Search'
  if(name==='(not set)')return 'Unassigned'
  return name+' / '+medium
}
export function group(rows:Row[],label:(d:string[])=>string){
  const sums=new Map<string,number[]>()
  for(const {dim,values} of rows){
    const key=label(dim)
    if(!key)continue
    const sum=sums.get(key)??values.map(()=>0)
    values.forEach((v,i)=>sum[i]+=v)
    sums.set(key,sum)
  }
  return [...sums].map(([name,values])=>({name,values})).sort((a,b)=>b.values[0]-a.values[0])
}
export function internalPath([ref,page]:string[]){
  try{
    const u=new URL(ref)
    if(!['dancewithceech.com','www.dancewithceech.com'].includes(u.hostname)||u.pathname===page)return ''
    if([u.pathname,page].some(p=>!p.startsWith('/')||/^\/(admin|api|auth|attendance|profile|dashboard)(\/|$)/i.test(p)))return ''
    return u.pathname+' → '+page
  }catch{return ''}
}
export const actions={
  consultation_link_clicked:'Consultation clicks', consultation_form_started:'Booking starts',
  consultation_booking_confirmed:'Booked consultations',inquiry_confirmed:'Lesson inquiries',
  sign_up:'Registrations',running_man_waitlist_joined:'Waitlist joins',
  running_man_checkout_opened:'Checkout starts',purchase:'Purchases'
}
export function results(rows:Row[]){
  const bySource=new Map<string,number[]>()
  const byAction=Object.keys(actions).map(()=>0)
  for(const {dim,values} of rows){
    const index=Object.keys(actions).indexOf(dim[3])
    if(index===-1)continue
    const channel=source(dim)
    const bucket=bySource.get(channel)??byAction.map(()=>0)
    bucket[index]+=values[0]
    byAction[index]+=values[0]
    bySource.set(channel,bucket)
  }
  const columns=Object.values(actions).map((label,index)=>({label,index}))
    .filter(({index})=>byAction[index]>0)
    .sort((a,b)=>byAction[b.index]-byAction[a.index])
  return {byAction,bySource,columns}
}
export function profileQuery(start:string,end:string){
  const params=new URLSearchParams({dailyMetric:'WEBSITE_CLICKS'})
  for(const [when,date] of [['start',start],['end',end]]){
    date.split('-').forEach((part,i)=>params.set('dailyRange.'+when+'_date.'+['year','month','day'][i],String(Number(part))))
  }
  return params
}

// Preserve Search Console's URL breakdown without exposing query values.
export function searchPageLabels(rows:{keys?:string[]}[]){
  const variants=new Map<string,number>()
  return rows.map(({keys})=>{
    try{
      const url=new URL(keys?.[0]??'')
      const label=(url.protocol==='http:'?'http://':'')+url.host+url.pathname
      if(!url.search&&!url.hash)return label
      const index=(variants.get(label)??0)+1
      variants.set(label,index)
      return label+' · variant '+index
    }catch{return 'Unknown URL'}
  })
}

// Only show a dated, continuous slice. A missing day cannot be counted as zero.
export function clickSnapshot(rows:{day:string;clicks:number}[],range:Range){
  if(!rows.length)return
  const start=rows[0].day,end=rows[rows.length-1].day
  if(start<range.start||end>range.end||rows.some((row,i)=>
    row.day!==shift(start,i)||!Number.isSafeInteger(row.clicks)||row.clicks<0))return
  return {start,end,clicks:rows.reduce((total,row)=>total+row.clicks,0)}
}
