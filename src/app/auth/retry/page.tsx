import { isBeatFirstStaging } from '@/lib/beatfirst-engagement-config'
import { cookies } from 'next/headers'
import Link from 'next/link'
import GoogleLogin from '@/components/attendance/GoogleLogin'
import { recoveryDestination } from '@/lib/auth-recovery'
import styles from '@/components/attendance/Attendance.module.css'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Try signing in again | Dance With Ceech', robots: { index: false, follow: false } }

export default async function RetrySignIn() {
  const jar = await cookies()
  const origin = process.env.AUTH_URL || process.env.NEXTAUTH_URL || 'https://dancewithceech.com'
  const destination = recoveryDestination(jar.get('__Secure-authjs.callback-url')?.value ?? jar.get('authjs.callback-url')?.value, origin)
  if (isBeatFirstStaging() || destination.split('?')[0] === '/beat-first') return <main className={styles.shell}>
    <h1>Sign in to BeatFirst</h1>
    <p>Return to the same browser and try again to save your rounds.</p>
    <GoogleLogin returnTo={/^\/beat-first\?continue=[0-9a-f-]{36}$/i.test(destination) ? destination : '/beat-first'} />
    <Link href="/beat-first">Back to the game</Link>
  </main>
  const practice = destination.startsWith('/practice')
  return <main className={styles.shell}>
    <Link href="/">Dance With Ceech</Link>
    <h1>Let’s try signing in again</h1>
    <p>Your sign-in could not be completed. Start a fresh Google sign-in below.</p>
    <p>{practice ? 'Open your practice or challenge link in the same browser and finish signing in there.' : 'If you switched browsers, open the class QR link in Safari or Chrome and finish signing in there.'}</p>
    <GoogleLogin returnTo={destination} />
    {!practice && <p>If your attendance window has ended, ask your instructor to reopen it and scan the new QR code.</p>}
  </main>
}
