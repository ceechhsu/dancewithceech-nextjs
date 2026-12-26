import 'server-only'
import {isBeatFirstStaging} from '../beatfirst-engagement-config'

export const businessProvider = 'google-business'

// Only the isolated staging branch and the production owner dashboard can register this provider.
export function reviewsClient(env: Record<string, string | undefined> = process.env) {
  if (env.OWNER_DASHBOARD_ENABLED !== 'true') return
  const production = env.VERCEL_ENV === 'production' && env.BEATFIRST_STAGING_ISOLATION !== '1' &&
    (!env.VERCEL_TARGET_ENV || env.VERCEL_TARGET_ENV === 'production')
  if (!production && !isBeatFirstStaging(env)) return
  const clientId = env.GBP_GOOGLE_CLIENT_ID
  const clientSecret = env.GBP_GOOGLE_CLIENT_SECRET
  if (!clientId?.startsWith('907210884229-') || !clientSecret) return
  return {clientId, clientSecret}
}

export function grantProvider(provider: 'reports' | 'business') {
  return provider === 'business' && reviewsClient() ? businessProvider : 'google'
}

// Previous grants belong to the website client until the owner explicitly reconnects.
export function refreshClient(provider: 'reports' | 'business', savedClient: unknown) {
  const site = {clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET}
  if (savedClient === undefined || savedClient === site.clientId) {
    if (site.clientId && site.clientSecret) return {clientId: site.clientId, clientSecret: site.clientSecret}
    return
  }
  const reviews = reviewsClient()
  if (provider === 'business' && reviews?.clientId === savedClient) return reviews
}
