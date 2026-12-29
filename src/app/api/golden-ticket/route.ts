import { createHash, createHmac, randomBytes, randomInt } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { beatFirstStagingDatabase, productionDatabaseHost } from '@/lib/beatfirst-engagement-config'
import { readBody } from '@/lib/beatfirst-studio-service'
import { giveawayMode, isEntryOpen, ticketDay } from '@/lib/golden-ticket-window'

export const runtime = 'nodejs'

const staging = 'https://rpqzxwqylxoewhckcknp.supabase.co'
const production = 'https://' + productionDatabaseHost

// Use only the site's server credentials paired with the exact production host.
function liveDatabase() {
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

const cookieName = 'dwc_golden_ticket'
const cookiePattern = new RegExp('(?:^|;\\s*)' + cookieName + '=([a-f0-9]{64})(?:;|$)')
const token = () => randomBytes(32).toString('hex')
const digest = (value: string) => createHash('sha256').update(value).digest('hex')
const mac = (secret: string, value: string) => createHmac('sha256', secret).update(value).digest('hex')
const json = (body: object, status = 200) =>
  NextResponse.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })
const fail = (error: string, status = 400) => json({ error }, status)
const unavailable = () => fail('Tickets are unavailable right now. Please try again later.', 503)
const badCode = () => fail('Check your code or request a new one in this browser.', 401)

function withCookie(response: NextResponse, value: string, maxAge: number) {
  response.cookies.set(cookieName, value, {
    httpOnly: true, secure: true, sameSite: 'strict', path: '/api/golden-ticket', maxAge,
  })
  return response
}

function address(input: unknown) {
  if (typeof input !== 'string') return ''
  const email = input.trim().toLowerCase()
  const [name] = email.split('@')
  if (email.length > 254 || name.length > 64 || name.endsWith('.') || email.includes('..')) return ''
  return /^[a-z0-9_+%-][a-z0-9_+%.'-]*@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(email) ? email : ''
}

async function sendCode(key: string, email: string, code: string, id: string, preview: boolean) {
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json', 'Idempotency-Key': 'ticket-' + id },
    body: JSON.stringify({
      from: 'Dance With Ceech <noreply@dancewithceech.com>', to: [email],
      subject: 'Your Dance With Ceech verification code',
      text: (preview ? 'Your Golden Ticket preview code is ' : 'Your Golden Ticket code is ') + code + '.\n\n' +
        'Enter it in the same browser within 10 minutes.\n\nIf you didn’t request this code, you can ignore this email.',
    }),
  })
  return response.ok
}

export async function POST(request: Request) {
  const mode = giveawayMode()
  if (!mode) return fail('Not found.', 404)
  const preview = mode === 'preview'
  const campaignId = preview ? 'new-year-2027-preview' : 'new-year-2027'
  // Next can use an internal hostname for the URL behind the preview proxy.
  const url = new URL(request.url)
  const host = request.headers.get('host') || url.host
  const origin = (process.env.VERCEL === '1' ? 'https:' : url.protocol) + '//' + host
  if (request.method !== 'POST' || request.headers.get('origin') !== origin ||
      request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') {
    return fail('Open the Golden Ticket on the homepage to continue.', 403)
  }

  let body: Record<string, unknown>
  try { body = await readBody(request) } catch { return fail('Please check your entry.') }
  const { action } = body
  if (action !== 'status' && action !== 'send' && action !== 'verify' && action !== 'claim' && action !== 'forget') {
    return fail('Please check your entry.')
  }
  const now = new Date()
  const today = ticketDay(now)
  const guest = { verified: false, days: [], today }
  if (action !== 'status' && action !== 'forget' && !isEntryOpen(now)) {
    return fail('The entry window is closed.', 409)
  }
  const cookie = request.headers.get('cookie')?.match(cookiePattern)?.[1]
  const current = action === 'send' ? token() : cookie
  if (!current) {
    if (action === 'status') return json(guest)
    if (action === 'forget') return withCookie(json(guest), '', 0)
    if (action === 'verify') return badCode()
    return fail('Verify your email to claim a ticket.', 401)
  }
  const email = address(body.email)
  if (action === 'send') {
    if (!email) return fail('Enter a valid email address.')
    if (body.accepted !== true) return fail('Confirm you’re 18 or older and agree to the rules and video requirement.')
  }
  if (action === 'verify' && (typeof body.code !== 'string' || !/^\d{6}$/.test(body.code))) {
    return fail('Enter the six-digit code.')
  }

  try {
    const config = preview ? beatFirstStagingDatabase() : liveDatabase()
    const target = preview ? staging : production
    if (!config || new URL(config.url).href !== target + '/') return unavailable()
    const db = createClient(target, config.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    })
    const args = { p_campaign: campaignId, p_action: action, p_today: today, p_token_hash: digest(current) }
    if (action === 'send') {
      const key = process.env.RESEND_API_KEY?.trim()
      if (!key) return fail('Email verification is unavailable right now.', 503)
      const network = process.env.VERCEL === '1' ? request.headers.get('x-forwarded-for')?.split(',')[0].trim() : 'local'
      if (!network) return unavailable()
      const code = String(randomInt(1000000)).padStart(6, '0')
      const { data, error } = await db.rpc('golden_ticket', {
        ...args, p_email: email, p_code_hash: mac(current, code),
        p_network_hash: mac(config.key, 'ticket-network:' + network),
      })
      if (error) return unavailable()
      if (data?.retry) return fail('A new day just started. Please try again.', 409)
      if (data?.limited) return fail('Please wait before requesting another code.', 429)
      if (!data?.reserved) return unavailable()
      if (!await sendCode(key, email, code, args.p_token_hash, preview)) return fail('We couldn’t send your code. Try again later.', 503)
      return withCookie(json({ sent: true }), current, 600)
    }

    // Exchange the short-lived challenge for a fresh, revocable session.
    const session = action === 'verify' ? token() : null
    const { data, error } = await db.rpc('golden_ticket', session ? {
      ...args, p_email: body.email === undefined ? null : email,
      p_code_hash: mac(current, String(body.code)), p_session_hash: digest(session),
    } : args)
    if (error || !data) return unavailable()
    if (data.retry) return fail('A new day just started. Please try again.', 409)
    if (action === 'forget') return withCookie(json(guest), '', 0)
    if (data.verified !== true) {
      if (action === 'status') return json(data.pending && isEntryOpen(now) ? { ...guest, pending: true } : guest)
      return session ? badCode() : fail('Verify your email to claim a ticket.', 401)
    }
    const response = json({ verified: true, days: data.days, today })
    return session ? withCookie(response, session, 7 * 86400) : response
  } catch {
    return unavailable()
  }
}
