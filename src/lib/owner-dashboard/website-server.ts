import 'server-only'
import { auth } from '@/auth'
import { requireOwner } from './server'
import { isBeatFirstStaging } from '../beatfirst-engagement-config'
import { connection,scopes,historicalClicks } from './website-grants'
import { period,clickSnapshot,type Params } from './website'
import { analyticsReports,profileReport,searchReports,type Ga } from './website-api'

export async function loadWebsite(params:Params) {
  await requireOwner()
  const session=await auth()
  const sub=(session?.user as {googleSub?:string})?.googleSub
  if(!sub)throw Error('Missing owner')
  const now=new Date().toISOString(),range=period(params,now)
  const [reports,business]=await Promise.all([connection('reports',sub),connection('business',sub)])
  const [analytics,search,profile]=await Promise.all([
    reports.token&&reports.approved?.includes(scopes.reports[0])?analyticsReports(reports.token,range):
      {ga:{} as Ga,issues:reports.token?['Grant Google Analytics access to view traffic.']:[],zone:''},
    reports.token&&reports.approved?.includes(scopes.reports[1])?searchReports(reports.token,range):undefined,
    business.token?profileReport(business.token,range):undefined
  ])
  const snapshot=profile?.quota?clickSnapshot(await historicalClicks(range.start,range.end),range):undefined
  return {range,now,...analytics,search,profile,snapshot,preview:isBeatFirstStaging(),reports:reports.state,business:business.state,
    failed:(params.check==='reports'&&!reports.token)||(params.check==='business'&&!business.token)}
}
export type Website=Awaited<ReturnType<typeof loadWebsite>>
