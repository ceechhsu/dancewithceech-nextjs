import 'server-only'
import { cookies } from 'next/headers'
import { encode, decode } from 'next-auth/jwt'
import { createClient } from '@supabase/supabase-js'
import { resolveStudioDatabaseConfig } from '../beatfirst-studio-store'
import { isBeatFirstStaging, productionDatabaseHost } from '../beatfirst-engagement-config'
import { businessProvider, grantProvider, refreshClient, reviewsClient } from './website-client'
import { DASHBOARD_OWNER_EMAIL } from './access'

export const scopes = {
  reports: ['https://www.googleapis.com/auth/analytics.readonly','https://www.googleapis.com/auth/webmasters.readonly'],
  business: ['https://www.googleapis.com/auth/business.manage']
}
export type Provider = keyof typeof scopes
const intent = '__Host-dwc-google-reports'
function keys(kind:string) {
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET
  if (!secret) throw Error('Missing encryption key')
  return {secret,salt:'dwc.website.'+(isBeatFirstStaging()?'preview':'production')+'.'+kind}
}
function database() {
  if(process.env.OWNER_DASHBOARD_ENABLED !== 'true') throw Error('Disabled')
  const {url,key}=resolveStudioDatabaseConfig(process.env)
  if(new URL(url).origin !== 'https://'+(isBeatFirstStaging()?'rpqzxwqylxoewhckcknp.supabase.co':productionDatabaseHost)) throw Error('Incorrect storage')
  return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:(url,init)=>fetch(url,{...init,cache:'no-store',signal:AbortSignal.timeout(7000)})}})
}
function grants() {
  return database().from('owner_website_grants')
}
export async function historicalClicks(start:string,end:string) {
  try {
    const {data,error}=await database().from('owner_website_profile_clicks').select('day,clicks')
      .gte('day',start).lte('day',end).order('day')
    return error||!data?[]:data
  } catch { return [] }
}
export async function beginGrant(provider:Provider,sub:string) {
  const jar=await cookies()
  jar.set(intent,await encode({...keys('intent'),token:{provider,sub},maxAge:600}),
    {secure:true,httpOnly:true,sameSite:'lax',path:'/',maxAge:600})
}

// The normal player login never requests reporting access. Even a custom
// authorization URL cannot install a grant without the owner's signed intent.
export async function captureGrant(profile:{email?:string|null;email_verified?:boolean|null;sub?:string|null},
  account:{provider:string;scope?:string;refresh_token?:string}) {
  if(process.env.OWNER_DASHBOARD_ENABLED!=='true'||profile.email_verified!==true||
    profile.email?.toLowerCase()!==DASHBOARD_OWNER_EMAIL||!profile.sub) return
  const jar=await cookies()
  const cookie=jar.get(intent)?.value
  if(!cookie)return
  jar.delete(intent)
  const requested=await decode({...keys('intent'),token:cookie})
  const provider=requested?.provider
  if(requested?.sub!==profile.sub||(provider!=='reports'&&provider!=='business'))return
  if(account.provider!==grantProvider(provider))return
  const clientId=account.provider===businessProvider?reviewsClient()?.clientId:process.env.GOOGLE_CLIENT_ID
  if(!clientId)return
  const approved=account.scope?.split(' ')??[]
  if(!account.refresh_token||!scopes[provider].some(s=>approved.includes(s)))return
  const payload=await encode({...keys(provider),maxAge:365*86400,
    token:{refresh:account.refresh_token,approved,sub:profile.sub,clientId}})
  const {error}=await grants().upsert({provider,payload,connected_at:new Date().toISOString()})
  if(error)throw Error('Connection unavailable')
  return true
}
export async function removeGrant(provider:Provider){
  const {error}=await grants().delete().eq('provider',provider)
  if(error)throw Error('Unable to disconnect')
}
export type Connection = {state:'missing'|'expired'|'error'|'connected';token?:string;approved?:string[]}
export async function connection(provider:Provider,sub:string):Promise<Connection>{
  try{
    const {data,error}=await grants().select('payload').eq('provider',provider).maybeSingle()
    if(error)return {state:'error'}
    if(!data)return {state:'missing'}
    const access=await decode({...keys(provider),token:data.payload}).catch(()=>null)
    if(access?.sub!==sub||typeof access.refresh!=='string'||!Array.isArray(access.approved))return {state:'expired'}
    const client=refreshClient(provider,access.clientId)
    if(!client)return {state:'expired'}
    const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',cache:'no-store',redirect:'error',
      signal:AbortSignal.timeout(8000),body:new URLSearchParams({
        client_id:client.clientId,client_secret:client.clientSecret,
        refresh_token:access.refresh,grant_type:'refresh_token'
      })})
    const result=await response.json()
    if(!response.ok||!result.access_token)return {state:result.error==='invalid_grant'?'expired':'error'}
    return {state:'connected',token:result.access_token,approved:access.approved}
  }catch{return {state:'error'}}
}
