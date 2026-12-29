import { productionDatabaseHost } from './beatfirst-engagement-config'

export const liveCampaign = 'new-year-2027'
export const ticketSender = 'Dance With Ceech <noreply@dancewithceech.com>'
export const production = 'https://' + productionDatabaseHost

// Use only the site's server credentials paired with the exact production host.
export function liveDatabase() {
  const env = process.env
  const pairs = [
    [env.ATTENDANCE_SUPABASE_URL, env.ATTENDANCE_SUPABASE_SERVICE_ROLE_KEY],
    [env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY],
  ]
  for (const [url, key] of pairs) {
    if (key?.trim() && (url?.trim() === production || url?.trim() === production + '/')) {
      return { url: production, key: key.trim() }
    }
  }
  return null
}
