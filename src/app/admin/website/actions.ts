'use server'
import { redirect } from 'next/navigation'
import { auth, signIn } from '@/auth'
import { requireOwner } from '@/lib/owner-dashboard/server'
import { beginGrant, removeGrant, scopes } from '@/lib/owner-dashboard/website-grants'
import { grantProvider } from '@/lib/owner-dashboard/website-client'
import { DASHBOARD_OWNER_EMAIL } from '@/lib/owner-dashboard/access'

export async function manageConnection(form:FormData){
  await requireOwner()
  const provider=form.get('provider')
  if(provider!=='reports'&&provider!=='business')throw Error('Unknown connection')
  if(form.get('action')==='disconnect'){
    await removeGrant(provider)
    redirect('/admin/website')
  }
  const session=await auth()
  const sub=(session?.user as {googleSub?:string})?.googleSub
  if(!sub)throw Error('Owner required')
  await beginGrant(provider,sub)
  await signIn(grantProvider(provider),{redirectTo:'/admin/website?check='+provider},{
    scope:['openid','email','profile',...scopes[provider]].join(' '),
    access_type:'offline',prompt:'consent',login_hint:DASHBOARD_OWNER_EMAIL
  })
}
