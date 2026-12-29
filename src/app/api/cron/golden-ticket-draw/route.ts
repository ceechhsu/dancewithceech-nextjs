import { timingSafeEqual } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { DASHBOARD_OWNER_EMAIL } from '@/lib/owner-dashboard/access'
import { giveawayMode } from '@/lib/golden-ticket-window'
import { liveCampaign, liveDatabase, ticketSender } from '@/lib/golden-ticket-database'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const response = (body: object, status = 200) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'private, no-store' } })

const prizes = [
  { label: 'first', minutes: 60, coaching: 'We’ll work through your moves together and make a practice plan you can use at home.' },
  { label: 'second', minutes: 30, coaching: 'Pick one move you’d like to work on. We’ll break it down and practice it together.' },
  { label: 'third', minutes: 10, coaching: 'I’ll show you one adjustment and give you a drill you can practice on your own.' },
] as const

type Winner = { place: number, ticket_id: string, email: string }

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.method !== 'GET') return false
  const actual = Buffer.from(request.headers.get('authorization') || '')
  const expected = Buffer.from('Bearer ' + secret)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

// The body and key stay identical if the provider accepts a message but our
// process stops before recording its receipt. Never log the email or response.
async function notify(winner: Winner) {
  const key = process.env.RESEND_API_KEY?.trim()
  const prize = prizes[winner.place - 1]
  if (!key || !prize || !winner.ticket_id || !winner.email) return null
  const result = await fetch('https://api.resend.com/emails', {
    method: 'POST', redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: 'Bearer ' + key, 'Content-Type': 'application/json',
      'Idempotency-Key': liveCampaign + '/winner/' + winner.ticket_id,
    },
    body: JSON.stringify({
      from: ticketSender, to: [winner.email], reply_to: DASHBOARD_OWNER_EMAIL,
      subject: 'You won a ' + prize.minutes + '-minute dance lesson with Ceech!',
      text: [
        'Congratulations! Your Golden Ticket won ' + prize.label + ' prize, a free ' + prize.minutes + '-minute private online dance lesson with me.',
        prize.coaching,
        'To claim your lesson, reply within 72 hours of this email with a short video of yourself dancing or a private link I can open. If I don’t hear back with your video in time, I’ll offer the lesson to an alternate.',
        'I’ll review your video privately before we meet. We’ll set up a time for your lesson by email.',
        'Looking forward to dancing with you!',
        'Ceech\nDance With Ceech',
      ].join('\n\n'),
    }),
  })
  if (!result.ok) return null
  const { id } = await result.json()
  return typeof id === 'string' && id ? id : null
}

export async function GET(request: Request) {
  if (giveawayMode() !== 'live') return response({ error: 'Not found.' }, 404)
  if (!authorized(request)) return response({ error: 'Unauthorized.' }, 401)
  // Cron uses UTC without a year field. Bound both the year and the retry
  // period here. The database independently checks its own Pacific clock.
  const now = Date.now()
  if (now < Date.parse('2027-01-06T12:00:00-08:00') || now >= Date.parse('2027-01-07T00:00:00-08:00')) {
    return response({ status: 'outside-window' })
  }
  const config = liveDatabase()
  const failed = () => response({ error: 'Drawing or notification incomplete.' }, 503)
  if (!config) return failed()
  try {
    const db = createClient(config.url, config.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: (url, options) => fetch(url, {
        ...options, cache: 'no-store', signal: AbortSignal.timeout(6000),
      }) },
    })
    const { data, error } = await db.rpc('golden_ticket_draw')
    if (error || data?.status !== 'ready' || !Array.isArray(data.pending) || data.pending.length > 3) return failed()
    let accepted = 0
    for (const winner of data.pending as Winner[]) {
      try {
        const messageId = await notify(winner)
        if (!messageId) continue
        const receipt = await db.rpc('golden_ticket_mark_sent', {
          p_place: winner.place, p_ticket_id: winner.ticket_id, p_message_id: messageId,
        })
        if (!receipt.error && receipt.data === true) accepted++
      } catch {
        // Keep processing other winners. Only unacknowledged notices retry.
      }
    }
    if (accepted !== data.pending.length) return failed()
    return response({ status: 'complete', accepted })
  } catch {
    return failed()
  }
}
