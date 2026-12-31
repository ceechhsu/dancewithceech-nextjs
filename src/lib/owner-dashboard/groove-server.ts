import 'server-only'
import { requireOwner,ownerDatabase } from './server'
import { beatFirstStudioEnabled,isBeatFirstStaging,productionDatabaseHost } from '../beatfirst-engagement-config'
import { resolveStudioDatabaseConfig } from '../beatfirst-studio-store'
import { grooveReport,localDay,shift,type Activity } from './groove'

export async function loadGrooveReport(params:{days?:string;end?:string}){
 await requireOwner()
 const preview=isBeatFirstStaging()
 if(!beatFirstStudioEnabled())throw Error('Game disabled')
 const config=resolveStudioDatabaseConfig(process.env)
 if(new URL(config.url).origin!=='https://'+(preview?'rpqzxwqylxoewhckcknp.supabase.co':productionDatabaseHost))throw Error('Incorrect game database')
 const db=ownerDatabase(config)
 const now=new Date().toISOString(),today=localDay(now)
 const end=params.end&&/^\d{4}-\d{2}-\d{2}$/.test(params.end)&&params.end<=today&&params.end>=shift(today,-59)&&
   Number.isFinite(Date.parse(params.end))&&shift(params.end,0)===params.end?params.end:today
 const length=Math.min(params.days==='30'?30:params.days==='7'?7:1,60-Math.round((Date.parse(today)-Date.parse(end))/86400000))
 const rows:Activity[]=[]
 for(;;){
   const {data,error}=await db.from('groove_activity')
    .select('started,updated,person,visit,guest,label,active_ms,converted,counters,country_code,region,city')
    .gte('started',shift(today,-59)+'T00:00:00Z').lte('started',now)
    .order('started').order('segment').range(rows.length,rows.length+499)
   if(error||!data)throw Error('Activity unavailable')
   rows.push(...data)
   if(data.length<500)break
 }
 return {preview,now,report:grooveReport(rows,today,end,length)}
}
