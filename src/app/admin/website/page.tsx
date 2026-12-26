import {RefreshCw, ArrowUpRight, ChartNoAxesCombined, MapPin} from 'lucide-react'
import GoogleLogin from '@/components/attendance/GoogleLogin'
import OwnerSidebar from '@/components/owner-dashboard/OwnerSidebar'
import {OwnerDashboardError} from '@/lib/owner-dashboard/server'
import {loadWebsite,type Website} from '@/lib/owner-dashboard/website-server'
import {actions,assistants,listingUrl,group,internalPath,results,searchPageLabels,source,type Params,type Row} from '@/lib/owner-dashboard/website'
import {shift} from '@/lib/owner-dashboard/groove'
import {manageConnection} from './actions'
import Table from './Table'
import base from '@/components/owner-dashboard/Dashboard.module.css'
import s from './website.module.css'

export const dynamic='force-dynamic'
export const metadata={title:'Website Analytics | Dance With Ceech',robots:{index:false,follow:false}}
const path='/admin/website'
const day=(date:string)=>new Date(date+'T12:00Z').toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
const num=(n?:number)=>n===undefined?'—':n.toLocaleString('en-US',{maximumFractionDigits:1})
const time=(n?:number)=>n===undefined?'—':n>=60?Math.floor(n/60)+'m '+Math.floor(n%60)+'s':num(n)+'s'
const hour=(i:number)=>(i%12||12)+(i<12?' AM':' PM')
const avg=(n:number,d:number)=>d?n/d:'—'
function Delta({n,old}:{n?:number;old?:number}){
  if(n===undefined||old===undefined)return null
  const diff=old?(n-old)*100/old:0
  return <span className={s.delta} data-direction={Math.sign(n-old)}>{!old?n?'New':'No change':(diff>0?'+':'')+num(diff)+'%'}</span>
}
function Connect({provider,data}:{provider:'reports'|'business';data:Website}){
  const state=data[provider], main=provider==='reports'
  const Icon=main?ChartNoAxesCombined:MapPin
  return <form action={manageConnection} className={s.connect}>
    <input type="hidden" name="provider" value={provider}/>
    <Icon size={21}/><div><h3>{main?'Analytics & Search Console':'Business Profile'}</h3>
    <p>{main?'Read traffic and search reports with your Google owner account.':'Optional. Google requires management permission even for click counts. This dashboard only reads performance data.'}</p>
    {state==='expired'&&<p>Authorization expired. Please reconnect.</p>}
    {state==='error'&&<p>We couldn’t check the connection. Refresh or reconnect.</p>}</div>
    <div><button name="action" value="connect">{state==='missing'?'Connect':'Reconnect'}</button>
    {state!=='missing'&&<button name="action" value="disconnect">Disconnect</button>}</div>
  </form>
}
function Connections({data}:{data:Website}){
  return <details className={s.panel} open={data.reports!=='connected'||data.failed||(!data.ga.totals&&!!data.issues.length)}>
    <summary>Google connections <span>{data.reports==='connected'?'Reports connected':'Set up reports'}</span></summary>
    {data.failed&&<p>Google did not return a usable grant. Reconnect and select the requested reports.</p>}
    <Connect provider="reports" data={data}/><Connect provider="business" data={data}/>
    <p>Only the owner can view these reports. Disconnect removes the saved connection here. You can also manage permissions in <a href="https://myaccount.google.com/connections" target="_blank" rel="noreferrer">Google Account ↗</a>.</p>
  </details>
}
function Dates({data:{range:r,zone,now}}:{data:Website}){
  return <>
  <div className={s.filters}><nav aria-label="Reporting period">{[1,0,7,30,90].map(len=>{
    const end=len?r.today:shift(r.today,-1)
    return <a key={len} href={path+'?days='+(len||1)+'&end='+end} aria-current={r.length===(len||1)&&r.end===end?'page':undefined}>
      {len===1?'Today':!len?'Yesterday':len+' days'}</a>
  })}</nav>
  <form action={path}><input type="date" name="start" required aria-label="From" defaultValue={r.start} max={r.today}/>
    <span>to</span><input type="date" name="end" required aria-label="Through" defaultValue={r.end} max={r.today}/><button>Apply</button></form></div>
  {r.invalid&&<p role="alert">Invalid dates. Select up to 366 days ending today or earlier.</p>}
  <p>{day(r.start)} – {day(r.end)} compared with {day(r.before)} – {day(r.until)} · {zone||'Property time'} · Updated {new Date(now).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZone:'America/Los_Angeles'})} PT</p>
  </>
}
function Trend({data:{range,ga}}:{data:Website}){
  const hourly=range.length===1
  const daily=new Map(ga.daily?.map(({dim,values})=>[dim[0],values]))
  const hours=new Map(ga.hours?.map(({dim,values})=>[Number(dim[0]),values[0]]))
  const points=Array.from({length:hourly?24:range.length},(_,i)=>{
    const date=shift(range.start,i)
    return {label:hourly?hour(i):day(date),n:hourly?hours.get(i)??0:daily.get(date.replaceAll('-',''))?.[0]??0}
  })
  const peak=Math.max(...points.map(d=>d.n))
  return <section className={s.panel}><h2>{hourly?'Visits by hour':'Daily visitors'}</h2>
    <p>{peak?'Peak · '+num(peak)+' on '+points.find(d=>d.n===peak)?.label:'No activity reported'}</p>
    <div className={s.chart}>{points.map(({label,n},i)=><div key={i} title={label+' · '+num(n)} aria-label={label+' · '+num(n)}>
      <i style={{height:n*100/(peak||1)+'%'}}/></div>)}</div>
    <div className={s.axis}>{[0,0.25,0.5,0.75,1].map(f=><span key={f}>{points[Math.round((points.length-1)*f)].label}</span>)}</div>
    <details><summary>View counts</summary><Table headers={hourly?['Hour','Visits']:['Date','Visitors','Visits','Views']}
      rows={hourly?points.map(p=>[p.label,p.n]):(ga.daily??[]).map(a=>[a.dim[0].replace(/^(....)(..)(..)$/, '$1-$2-$3'),...a.values])}/></details>
  </section>
}
function Overview({data}:{data:Website}){
  const {ga}=data
  function values(rows?:Row[]){
    if(!rows)return []
    const [users,sessions,views,seconds,rate,added,keys,revenue]=rows[0]?.values??Array(8).fill(0)
    return [users,sessions,views,sessions?seconds/sessions:undefined,sessions?rate*100:undefined,added,keys,revenue]
  }
  const now=values(ga.totals),prev=values(ga.prior)
  const labels=['Unique visitors','Visits','Page views','Engaged / visit','Engagement rate','New visitors','Key events','Purchase revenue']
  return <>
    {ga.totals&&<div className={s.tiles}>{labels.map((label,i)=><article key={label}>
      <p>{label}</p><strong>{i===3?time(now[i]):i===4&&now[i]!==undefined?num(now[i])+'%':i===7?now[i]?.toLocaleString('en-US',{style:'currency',currency:'USD'}):num(now[i])}</strong>
      <Delta n={now[i]} old={prev[i]}/></article>)}</div>}
    <div className={s.pair}>{(data.range.length===1?ga.hours:ga.daily)&&<Trend data={data}/>}
    {ga.audience&&<section className={s.panel}><h2>New and returning visitors</h2>
      <p>A person can appear in both groups during the same period.</p>
      <Ranks rows={ga.audience}/></section>}</div>
  </>
}
function Ranks({rows}:{rows:Row[]}){
  const max=Math.max(1,...rows.map(r=>r.values[0]))
  return <>{!rows.length&&<p>No data reported.</p>}{rows.slice(0,8).map(({dim,values},i)=><div className={s.bar} key={i}>
    <span>{dim.join(', ')}</span><b>{num(values[0])}</b><div><i style={{width:100*values[0]/max+'%'}}/></div>
  </div>)}</>
}
function Traffic({data:{ga,profile,business,snapshot}}:{data:Website}){
  const listing=(rows:Row[]|undefined,index:number)=>rows?(rows[0]?.values[index]??0):undefined
  const channels=group(ga.sources??[],source)
  const outcomes=results(ga.events??[])
  const lookup=(name:string)=>channels.find(c=>c.name===name)?.values[0]??0
  return <>
    {ga.sources&&<section className={s.panel} id="sources"><h2>Where visits came from</h2>
      <p>GA4 estimates visits separately for each breakdown, so rows can differ from the overall total. Revenue is in USD. Direct visits can include links that lost their referral information.</p>
      <Table headers={['Source','Visits','Engaged / visit','Key events','GA4 revenue']} formats={['','','time','','money']}
        rows={channels.map(({name,values:v})=>[name,v[0],avg(v[1],v[0]),v[2],v[3]])}/></section>}
    <div className={s.pair}>
      <section className={s.panel} id="business-profile"><h2>Google Business Profile</h2>
        <div className={s.numbers}>
          {['Unique visitors','Visits'].map((title,i)=><div key={title}>
            <strong>{num(listing(ga.listing,i))}</strong>{title} <Delta n={listing(ga.listing,i)} old={listing(ga.listingPrior,i)}/>
          </div>)}
          <div><strong>{num(profile?.clicks??snapshot?.clicks)}</strong>Website clicks
            {snapshot&&<span className={s.delta}>Snapshot · {day(snapshot.start)} – {day(snapshot.end)}</span>}
          </div>
        </div>
        <p>GA4 counts visitors and visits from the tagged listing link. Past untagged visits can’t be identified.</p>
        <p>{profile?.error??(profile?'Google reported listing clicks for '+profile.days+' days. A click can occur without a recorded visit.':business==='missing'?'Connect Business Profile for separate website click counts.':'Check the Business Profile connection.')}</p>
        {snapshot&&<p>The click snapshot comes from Windsor.ai and covers only the dates shown. One visitor can click more than once.</p>}
        {profile?.quota&&<p><a href="https://developers.google.com/my-business/content/prereqs" target="_blank" rel="noopener noreferrer">Check Google’s API approval requirements</a></p>}
        <details><summary>Website link for this listing</summary><code>{listingUrl}</code></details>
      </section>
      {ga.sources&&<section className={s.panel}><h2>AI referrals</h2><p>Visits with an identifiable source or campaign tag.</p>
        <Ranks rows={assistants.map(name=>({dim:[name],values:[lookup(name)]})).sort((a,b)=>b.values[0]-a.values[0])}/></section>}
    </div>
    {ga.events&&<section className={s.panel} id="outcomes"><h2>Conversions by source</h2>
      <p>Events received by Google Analytics. A dash means no event was reported. Registrations and purchases depend on sign_up and purchase events. Sales completed on other sites, including Printify, may be missing.</p>
      <Table headers={['Action','Events']} rows={Object.values(actions).map((label,i)=>[label,outcomes.byAction[i]||'—'])}/>
      {!!outcomes.bySource.size&&<Table headers={['Source',...outcomes.columns.map(c=>c.label)]}
        rows={Array.from(outcomes.bySource,([name,v])=>[name,...outcomes.columns.map(c=>v[c.index])])}/>}
    </section>}
  </>
}
function Pages({ga}:{ga:Website['ga']}){
  const pages=(ga.pages??[]).filter(row=>row.values[1]).map(({dim,values:v})=>[dim[0],v[1],v[2],v[0],avg(v[0],v[1]),v[3]])
  return <>
    {ga.pages&&['Page engagement','Blog performance'].map((label,i)=><section className={s.panel} id={i?'blog':'pages'} key={label}>
      <h2>{label}</h2><p>Ranked by total time in focus. Choose a column to sort by views or average time.</p>
      <Table headers={['Page','Views','Visitors','Total time','Avg. / view','Key events']} sort={3} formats={['','','','time','time']}
        rows={i?pages.filter(row=>String(row[0]).startsWith('/blog/')):pages}/></section>)}
    <div className={s.pair}>
      {ga.landings&&<section className={s.panel}><h2>Landing pages</h2><Table headers={['First page','Visits','Key events']} rows={ga.landings.map(r=>[r.dim[0],...r.values])}/></section>}
      {ga.journeys&&<section className={s.panel}><h2>Visitor journeys</h2><p>Page-to-page transitions with a known internal referrer.</p>
        <Table headers={['From → to','Views']} rows={group(ga.journeys,internalPath).map(r=>[r.name,...r.values])}/></section>}
    </div>
  </>
}
function Search({search}:{search:Website['search']}){
  if(!search||search.error||!search.terms)return <section className={s.panel}><h2>Google Search</h2><p>{search?.error||'Connect Search Console to see queries.'}</p></section>
  const t=search.totals,labels=searchPageLabels(search.pages)
  return <section className={s.panel} id="search"><h2>Google Search</h2>
    <p>{search.site} · Top 25 queries and URLs by clicks. Recent data may be incomplete. Some queries are withheld by Google.</p>
    <div className={s.numbers}><div><strong>{num(t?.clicks)}</strong> Clicks <Delta n={t?.clicks} old={search.prior?.clicks}/></div>
      <div><strong>{num(t?.impressions)}</strong> Impressions <Delta n={t?.impressions} old={search.prior?.impressions}/></div>
      <div><strong>{t?num(100*t.ctr)+'%':'—'}</strong> Click rate</div><div><strong>{num(t?.position)}</strong> Avg. position</div></div>
    {[search.terms,search.pages].map((items,i)=><Table key={i} headers={[i?'Search page':'Search query','Clicks','Impressions','Click rate','Position']}
      formats={['','','','pct']} rows={items.map((r,index)=>[i?labels[index]:r.keys?.[0]||'—',r.clicks,r.impressions,r.ctr,r.position])}/>)}
  </section>
}
function Report({data}:{data:Website}){
  const {ga,range:r}=data
  return <div className={s.page}>
    <div className={s.top}><div><small>{data.preview?'PRIVATE PREVIEW':'OWNER DASHBOARD'}　 /　 DANCEWITHCEECH.COM</small><h1>Website Analytics</h1></div>
      <div className={s.top}>{ga.live&&<span className={s.live}>{num(ga.live[0]?.values[0]??0)} active · last 30 min</span>}
      <a className={s.refresh} href={path+'?start='+r.start+'&end='+r.end}><RefreshCw size={15}/>Refresh</a></div></div>
    {data.reports!=='connected'&&<p>Connect Google to see who visits your website, how they find it and which pages lead to bookings.</p>}
    <Connections data={data}/>
    {data.issues.length>0&&<p role="status">{data.issues.join(' ')}</p>}
    {(data.reports==='connected'||data.business==='connected')&&<>
      <Dates data={data}/>
      {ga.totals&&<nav aria-label="Jump to report" className={s.jump}>
        {ga.sources&&<a href="#sources">Sources &amp; AI</a>}
        <a href="#business-profile">Business Profile</a>
        {ga.events&&<a href="#outcomes">Conversions</a>}
        {ga.pages&&<><a href="#pages">Pages</a><a href="#blog">Blog</a></>}
        {data.search?.terms&&<a href="#search">Google Search</a>}
        {ga.devices&&<a href="#audience">Audience</a>}
      </nav>}
      <Overview data={data}/><Traffic data={data}/><Pages ga={ga}/><Search search={data.search}/>
      <div className={s.pair} id="audience">{([['countries','Countries'],['cities','Cities'],['devices','Devices'],['hours','Peak hours']] as const).map(([key,label])=>{
        const rows=ga[key]
        return rows&&<section key={key} className={s.panel}><h2>{label}</h2><p>Visits · {label==='Peak hours'?data.zone:'Top results'}</p>
        <Ranks rows={key==='hours'?rows.map(row=>({...row,dim:[hour(Number(row.dim[0]))]})):rows}/></section>
      })}</div>
      <p>GA4 · 438753932 · Totals cover tagged public pages on dancewithceech.com and www. The 30-minute count covers the entire property. Today is partial. Blocked tags and private pages limit coverage. <a href="/admin/groove">View Groove District playtime <ArrowUpRight size={14}/></a></p>
    </>}
  </div>
}
export default async function WebsitePage({searchParams}:{searchParams:Promise<Params>}){
  let data:Website
  try{data=await loadWebsite(await searchParams)}
  catch(e){
    const status=e instanceof OwnerDashboardError?e.status:503
    return <main className="mx-auto max-w-xl px-6 py-24"><h1>Website Analytics</h1>
    {status===401||status===403?<><p>Sign in with your verified owner account to view these reports.</p><GoogleLogin returnTo={path}/></>:<p>Reports unavailable. <a href={path}>Retry</a></p>}</main>
  }
  return <div className={base.shell}><OwnerSidebar website preview={data.preview}/><main className={base.main}><Report data={data}/></main></div>
}
