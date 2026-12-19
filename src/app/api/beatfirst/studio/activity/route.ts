import { auth } from '@/auth'
import { beatFirstAccountsEnabled, beatFirstStudioEnabled } from '@/lib/beatfirst-engagement-config'
import { activity } from '@/lib/beatfirst-activity'
import { studioClient } from '@/lib/beatfirst-studio-store'

export const runtime='nodejs'
export async function POST(request:Request) {
  if(!beatFirstStudioEnabled() || !beatFirstAccountsEnabled()) return new Response(null,{status:404})
  return activity(request,()=>auth(),async row=>{
    const {error}=await studioClient().from('beatfirst_studio_activity')
      .upsert(row,{onConflict:'round_id,event',ignoreDuplicates:true})
    if(error) throw Error('Activity unavailable')
  })
}
