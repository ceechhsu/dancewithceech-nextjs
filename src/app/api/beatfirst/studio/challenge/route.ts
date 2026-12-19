import { auth } from '@/auth'
import { beatFirstAccountsEnabled, beatFirstChallengesEnabled, beatFirstStudioEnabled } from '@/lib/beatfirst-engagement-config'
import { duelRequest, type Duel, type DuelStore } from '@/lib/beatfirst-duels'
import { studioClient, createStudioStore } from '@/lib/beatfirst-studio-store'

export const runtime='nodejs'

function store():DuelStore {
  const db=studioClient()
  const table=()=>db.from('beatfirst_duels')
  return {
    async nickname(user) {
      const profile=await createStudioStore(db).profile(user)
      return profile?.listed?profile.displayName:null
    },
    async reserve({id,sender,invitee,state}) {
      const {data,error}=await db.rpc('beatfirst_reserve_duel',{p_id:id,p_sender:sender,p_invitee:invitee,p_state:state})
      if(error)throw error
      return data===true
    },
    async load(id) {
      const {data,error}=await table().select('*').eq('id',id).maybeSingle<Duel>()
      if(error)throw error
      return data
    },
    async list(user,invitee) {
      const results=await Promise.all([['sender',user],['opponent',user],['invitee',invitee]].map(([key,value])=>
        table().select('*').eq(key,value).order('updated_at',{ascending:false}).limit(30)))
      const rows=results.flatMap(({data,error})=>{if(error)throw error;return data})
        .sort((a,b)=>b.updated_at.localeCompare(a.updated_at))
      return [...new Map(rows.map(d=>[d.id,d as Duel])).values()].slice(0,30)
    },
    async update(d) {
      const {data,error}=await table().update({state:d.state,opponent:d.opponent,version:d.version+1,
        updated_at:new Date().toISOString()}).eq('id',d.id).eq('version',d.version).select('id')
      if(error)throw error
      return data.length===1
    }
  }
}

export async function POST(req:Request) {
  if(!beatFirstStudioEnabled()||!beatFirstAccountsEnabled())return new Response(null,{status:404})
  const key=process.env.RESEND_API_KEY
  const emailEnabled=beatFirstChallengesEnabled()
  return duelRequest(req,{
    session:()=>auth(),store,emailEnabled,
    async invite(email,id,name,level,format){
      const match=format===1?'Single match':'Best of '+format
      const link='https://dancewithceech.com/beat-first#challenge='+id
      const text=[
        name+' challenged you to a BeatFirst rhythm match!',
        'Level '+level+' · '+match,
        'Sign in with this Google account to accept. You can both play on your own time. Each round uses fresh scores and stays between the two of you.',
        'Open your challenge\n'+link,
        'If you weren’t expecting this invitation, you can ignore it. You haven’t been added to a mailing list.'
      ].join('\n\n')
      const res=await fetch('https://api.resend.com/emails',{
        method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'beatfirst-duel-'+id},
        body:JSON.stringify({from:'Dance With Ceech <noreply@dancewithceech.com>',to:[email],
          subject:'BeatFirst challenge from '+name+' · Level '+level,text}),signal:AbortSignal.timeout(10000)
      })
      if(!res.ok)throw Error('Challenge invitation unavailable')
    }
  })
}
