import {actions,profileCampaigns,profileQuery,type Range,type Row} from './website'
const analytics='https://analyticsdata.googleapis.com/v1beta/properties/438753932:'
const search='https://www.googleapis.com/webmasters/v3/sites'
const business='https://businessprofileperformance.googleapis.com/v1/locations/9606510620043048085:getDailyMetricsTimeSeries?'
const traffic=['sessionSource','sessionMedium','sessionCampaignName']
const overview=['totalUsers','sessions','screenPageViews','userEngagementDuration','engagementRate','newUsers','keyEvents','purchaseRevenue']
const listingMetrics=['totalUsers','sessions'] as const
const queries={
  listing:[[],listingMetrics],listingPrior:[[],listingMetrics],
  totals:[[],overview],prior:[[],overview],daily:[['date'],['totalUsers','sessions','screenPageViews']],
  audience:[['newVsReturning'],['totalUsers']],hours:[['hour'],['sessions']],
  sources:[traffic,['sessions','userEngagementDuration','keyEvents','purchaseRevenue']],
  events:[[...traffic,'eventName'],['eventCount']],
  pages:[['pagePath'],['userEngagementDuration','screenPageViews','totalUsers','keyEvents']],
  journeys:[['pageReferrer','pagePath'],['screenPageViews']],
  landings:[['landingPage'],['sessions','keyEvents']],
  countries:[['country'],['sessions']],cities:[['city','region','country'],['sessions']],
  devices:[['deviceCategory'],['sessions']],live:[[],['activeUsers']]
} as const
export type Query=keyof typeof queries
type Options={startDate:string;endDate:string}
export function gaBody(key:Query,range:Range){
  const [dims,metrics]=queries[key]
  const names={dimensions:dims.map(name=>({name})),metrics:metrics.map(name=>({name}))}
  if(key==='live')return {metrics:names.metrics}
  const dates:Options=key==='prior'||key==='listingPrior'?{startDate:range.before,endDate:range.until}:{startDate:range.start,endDate:range.end}
  const filters:object[]=[{filter:{fieldName:'hostName',inListFilter:{values:['dancewithceech.com','www.dancewithceech.com']}}}]
  // A single filtered total deduplicates visitors across sessions and campaign aliases.
  if(key==='listing'||key==='listingPrior')filters.push(
    {filter:{fieldName:'sessionSource',stringFilter:{matchType:'EXACT',value:'google',caseSensitive:false}}},
    {filter:{fieldName:'sessionCampaignName',inListFilter:{values:profileCampaigns,caseSensitive:false}}}
  )
  if(key==='events')filters.push({filter:{fieldName:'eventName',inListFilter:{values:Object.keys(actions)}}})
  if(key==='journeys')filters.push({filter:{fieldName:'pageReferrer',stringFilter:{matchType:'PARTIAL_REGEXP',value:'^https?://(www\\.)?dancewithceech\\.com/'}}})
  return {...names,dateRanges:[dates],dimensionFilter:{andGroup:{expressions:filters}},
    orderBys:[{metric:{metricName:metrics[0]},desc:true}],limit:'10000',currencyCode:'USD'}
}

class GoogleError extends Error{
  constructor(public status:number){super('Report unavailable')}
}
async function request<T>(token:string,url:string,body?:object):Promise<T>{
  const response=await fetch(url,{method:body?'POST':'GET',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(8500),
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})
  if(!response.ok)throw new GoogleError(response.status)
  return response.json()
}
function failure(e:unknown){
  if(e instanceof GoogleError){
    if(e.status===403)return 'Access denied. Check the Google property permissions and API access.'
    if(e.status===401)return 'Reconnect your Google account.'
    if(e.status===429)return 'Google request limit reached. Check quota or try later.'
    if(e.status===400)return 'Google rejected this report configuration.'
  }
  return 'Could not load this report. Try refreshing.'
}
type GAResponse={rows?:{dimensionValues?:{value?:string}[];metricValues:{value:string}[]}[];rowCount?:number;
  metadata?:{timeZone?:string;subjectToThresholding?:boolean;dataLossFromOtherRow?:boolean;samplingMetadatas?:unknown[]}}
export type Ga=Partial<Record<Query,Row[]>>
export async function analyticsReports(token:string,r:Range){
  const ga:Ga={},issues:string[]=[],queue=Object.keys(queries) as Query[]
  const notes=new Set<string>()
  let zone=''
  async function run(){
    for(let key=queue.shift();key;key=queue.shift()){
      try{
        const data=await request<GAResponse>(token,analytics+(key==='live'?'runRealtimeReport':'runReport'),gaBody(key,r))
        const meta=data.metadata
        if(meta?.timeZone)zone=meta.timeZone
        if(meta?.subjectToThresholding)notes.add('Google may hide small groups.')
        if(meta?.dataLossFromOtherRow||meta?.samplingMetadatas?.length)notes.add('Google grouped or sampled some results.')
        if((data.rowCount??0)>10000)notes.add('Showing the top 10,000 rows for '+key+'.')
        ga[key]=(data.rows??[]).map(row=>({dim:(row.dimensionValues??[]).map(x=>x.value??''),values:row.metricValues.map(x=>Number(x.value))}))
      }catch(e){
        if(e instanceof GoogleError&&[401,403,429].includes(e.status)){
          const message=e.status===403?'Google Analytics needs Viewer access to property 438753932 for the connected owner.':failure(e)
          if(!issues.includes(message))issues.push(message)
          queue.length=0
          return
        }
        issues.push(key+' — '+failure(e))
      }
    }
  }
  await Promise.all(Array.from({length:4},run))
  return {ga,issues:[...issues,...notes],zone}
}

type SearchRow={keys?:string[];clicks:number;impressions:number;ctr:number;position:number}
export async function searchReports(token:string,r:Range){
  try{
    const data=await request<{siteEntry?:{siteUrl:string;permissionLevel:string}[]}>(token,search)
    const site=['sc-domain:dancewithceech.com','https://dancewithceech.com/','https://www.dancewithceech.com/']
      .find(candidate=>data.siteEntry?.some(s=>s.siteUrl===candidate&&s.permissionLevel!=='siteUnverifiedUser'))
    if(!site)return {error:'This Google account has no verified Search Console property for dancewithceech.com.'}
    const query=async(dimensions:string[],startDate=r.start,endDate=r.end)=>{
      const result=await request<{rows?:SearchRow[]}>(token,search+'/'+encodeURIComponent(site)+'/searchAnalytics/query',
        {startDate,endDate,dimensions,type:'web',dataState:'all',rowLimit:25})
      return result.rows??[]
    }
    const [totals,prior,terms,pages]=await Promise.all([query([]),query([],r.before,r.until),query(['query']),query(['page'])])
    return {site,totals:totals[0],prior:prior[0],terms,pages}
  }catch(e){return {error:failure(e)}}
}
export async function profileReport(token:string,r:Range){
  try{
    const result=await request<{timeSeries?:{datedValues?:{value?:string}[]}}>(token,business+profileQuery(r.start,r.end))
    const days=result.timeSeries?.datedValues
    if(!days?.length)return {error:'No reported days for this period.'}
    return {clicks:days.reduce((sum,d)=>sum+Number(d.value??0),0),days:days.length}
  }catch(e){
    if(e instanceof GoogleError&&e.status===429)return {quota:true,error:'Google’s API quota is blocking live click counts.'}
    return {error:failure(e)}
  }
}
