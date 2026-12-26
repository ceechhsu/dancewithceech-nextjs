import NextAuth from 'next-auth'
import Google from 'next-auth/providers/google'
import { rosterGoogleProfile } from './lib/attendance/google-profile'
import { syncRosterProfile } from './lib/attendance/profile-sync'
import { getSupabaseServerKey } from './lib/supabase-server-key'
import { isBeatFirstStaging } from './lib/beatfirst-engagement-config'

import {businessProvider, reviewsClient} from './lib/owner-dashboard/website-client'

const reviews = reviewsClient()

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  pages: { error: '/auth/retry' },
  ...(process.env.AUTH_DIAGNOSTICS === 'true' ? { logger: {
    error(error: Error) {
      const cause = (error as Error & { cause?: { err?: Error } }).cause?.err
      const message = cause?.message ?? ''
      const category = /cookie was missing/i.test(message) ? 'missing-cookie'
        : /expired|exp.*claim/i.test(message) ? 'expired-cookie'
        : /decrypt|decryption|matching.*key/i.test(message) ? 'cookie-decryption-failed'
        : 'other'
      console.error('auth-diagnostic-error', JSON.stringify({ type: error.name, category }))
    },
  } } : {}),
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),
    ...(reviews ? [Google({...reviews, id: businessProvider, name: 'Business Profile reports'})] : []),
  ],
  callbacks: {
    async signIn({account, profile}) {
      if (account?.provider !== businessProvider) return true
      if (!reviews || !profile || !account.refresh_token) return false
      // A reporting callback may update a grant, but never establish a login session.
      const {captureGrant} = await import('./lib/owner-dashboard/website-grants')
      const saved = await captureGrant(profile, account)
      return saved ? '/admin/website?check=business#business-profile' : false
    },
    jwt({ token, profile }) {
      if (profile?.email) token.email = profile.email
      if (profile) {
        token.googleSub = profile.sub
        token.googleEmailVerified = profile.email_verified === true
        const fields = rosterGoogleProfile(profile)
        token.googleGivenName = fields?.first_name ?? null
        token.googleFamilyName = fields?.last_name ?? null
        token.googleProfileReady = !!fields
        token.picture = fields?.photo_url ?? null
      }
      return token
    },
    session({ session, token }) {
      if (token.email) session.user.email = token.email as string
      Object.assign(session.user, { googleSub: token.googleSub, googleEmailVerified: token.googleEmailVerified === true, googleGivenName: token.googleGivenName, googleFamilyName: token.googleFamilyName, googleProfileReady: token.googleProfileReady === true })
      return session
    },
  },
  events: {
    async signIn({ profile, account }) {
      if (profile && account?.provider === 'google' && account.refresh_token && process.env.OWNER_DASHBOARD_ENABLED === 'true') {
        try {
          const { captureGrant } = await import('./lib/owner-dashboard/website-grants')
          await captureGrant(profile, account)
        } catch { console.error('Owner report connection unavailable') }
      }
      if (isBeatFirstStaging()) return
      const { recordOwnerDirectorySignIn } = await import('./lib/owner-dashboard/recording')
      await recordOwnerDirectorySignIn(profile)
      const fields = rosterGoogleProfile(profile)
      if (!fields || process.env.ATTENDANCE_ENABLED !== 'true') return
      const url = process.env.ATTENDANCE_SUPABASE_URL || process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
      const key = process.env.ATTENDANCE_SUPABASE_URL ? process.env.ATTENDANCE_SUPABASE_SERVICE_ROLE_KEY : getSupabaseServerKey()
      if (!url || !key) return
      try {
        const { createClient } = await import('@supabase/supabase-js')
        const db = createClient(url, key, { auth: { persistSession: false } })
        await syncRosterProfile(db, fields)
      } catch { console.error('Attendance Google profile could not be refreshed') }
    },
  },
})
