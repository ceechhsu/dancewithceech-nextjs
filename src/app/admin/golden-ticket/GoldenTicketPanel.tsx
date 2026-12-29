'use client'

import { useState } from 'react'
import { CalendarDays, Check, LockKeyhole, RefreshCw, Search, Ticket } from 'lucide-react'
import { firstDay, lastDay, drawDay, ticketDay } from '@/lib/golden-ticket-window'
import type { GoldenTicketReport } from '@/lib/owner-dashboard/golden-ticket'
import base from '@/components/owner-dashboard/Dashboard.module.css'
import s from './ticket.module.css'

const calendar = Array.from({ length: 7 }, (_, i) => {
  const date = new Date(Date.parse(firstDay + 'T12:00Z') + i * 86400000)
  return { day: date.toISOString().slice(0, 10), label: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }) }
})
const pacific = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Los_Angeles', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit',
})
const dateTime = (iso: string) => pacific.format(new Date(iso))
const prizes = ['60-minute lesson', '30-minute coaching', '10-minute tune-up']
const pageSize = 25

function Drawing({ report }: { report: GoldenTicketReport }) {
  const { winners, drawnAt, asOf } = report
  const due = Date.parse(asOf) >= Date.parse(drawDay + 'T12:00:00-08:00')
  const expired = ticketDay(new Date(asOf)) > drawDay
  if (!drawnAt) return <section className={s.schedule} aria-label="Drawing schedule">
    <CalendarDays size={22} aria-hidden />
    <div><h2>Drawing · Jan 6, 2027 at noon Pacific</h2>
      <p>{due ? 'No drawing recorded yet. Refresh to check the results.' :
        'Up to three winners will receive an email for a 60, 30 or 10-minute coaching session.'}</p></div>
  </section>

  return <section className={s.results}>
    <h2>Drawing results</h2>
    <p>Drawn {dateTime(drawnAt)} Pacific. {winners.length
      ? 'Winners have 72 hours to reply with a video. Email acceptance does not confirm delivery.'
      : 'There were no eligible tickets.'}</p>
    <div className={s.prizes}>
      {winners.map(({ place, email, sentAt }) => <article key={place}>
        <span>#{place} · {prizes[place - 1]}</span>
        <strong>{email}</strong>
        {sentAt ? <>
          <p>Email accepted {dateTime(sentAt)}</p>
          <p>Reply due {pacific.format(Date.parse(sentAt) + 72 * 3600000)} PT</p>
        </> : <p className={s.pending}>{expired ? 'Check email status' : 'Email pending'}</p>}
      </article>)}
    </div>
  </section>
}

export default function GoldenTicketPanel({ report }: { report: GoldenTicketReport }) {
  const [query, setQuery] = useState('')
  const [day, setDay] = useState('')
  const [page, setPage] = useState(0)
  const { entrants, asOf } = report
  const today = ticketDay(new Date(asOf))
  const heading = today < firstDay ? 'Opens Dec 30' : today > lastDay ? 'Entries closed' : 'Entries open'
  const search = query.trim().toLowerCase()
  const matching = entrants.filter(e => (!day || e.days.includes(day)) && e.email.toLowerCase().includes(search))
  const start = page * pageSize
  const filtered = calendar.find(d => d.day === day)?.label
  const totals = calendar.map(d => entrants.filter(e => e.days.includes(d.day)).length)
  const total = totals.reduce((sum, count) => sum + count, 0)

  return <div className={s.page}>
    <div className={s.header}>
      <div>
        <p className={s.kicker}><LockKeyhole size={14} aria-hidden />Owner only · {heading}</p>
        <h1>Golden Ticket</h1>
        <p>Dec 30, 2026 – Jan 5, 2027 · Pacific time</p>
      </div>
      <div className={s.refresh}>
        <a href="/admin/golden-ticket"><RefreshCw size={15} aria-hidden /> Refresh</a>
        <p>Updated {dateTime(asOf)}</p>
      </div>
    </div>

    <section className={s.summary} aria-label="Giveaway totals">
      <div><h2>Unique entrants</h2><strong>{entrants.length.toLocaleString('en-US')}</strong></div>
      <div><h2>Total tickets</h2><strong>{total.toLocaleString('en-US')}</strong></div>
      <div className={s.daily}>
        <div><h2>Tickets per day</h2><p>{filtered ? 'Showing ' + filtered : 'Select a day to filter'}</p></div>
        <div className={s.calendar}>{calendar.map(({ day: date, label }, i) =>
          <button key={date} type="button" aria-pressed={day === date}
            disabled={today < date} onClick={() => { setDay(day === date ? '' : date); setPage(0) }}>
            <span>{label}</span>
            <b>{today < date ? '—' : totals[i].toLocaleString('en-US')}</b>
          </button>)}</div>
      </div>
    </section>

    <Drawing report={report} />

    <section className={s.register}>
      <div className={s.toolbar}>
        <div><h2>Entrants{filtered && ' · ' + filtered}</h2>
          <p>One row per verified mailbox. Ticket counts cover all seven days.</p>
        </div>
        <label className={base.search}>
          <Search size={17} aria-hidden />
          <input type="search" autoComplete="off" autoCapitalize="none" spellCheck={false}
            aria-label="Search by email" placeholder="Search by email" value={query}
            onChange={e => { setQuery(e.target.value); setPage(0) }} />
        </label>
      </div>
      {(day || query) && <div className={s.filter}>
        <p role="status">{matching.length} {matching.length === 1 ? 'match' : 'matches'}</p>
        <button type="button" onClick={() => { setQuery(''); setDay(''); setPage(0) }}>Clear filters</button>
      </div>}
      {matching.length ? <>
        <div className={s.labels} aria-hidden="true">
          <span>Verified email</span><span>Tickets</span><span>Entry dates</span>
        </div>
        <ul className={s.entries}>
          {matching.slice(start, start + pageSize).map(({ email, days, lastClaimAt }) =>
            <li key={email}>
              <div className={s.email}><strong>{email}</strong><p>Last entry {dateTime(lastClaimAt)} PT</p></div>
              <span className={s.amount}><Ticket size={15} aria-hidden /> {days.length}<span className={base.srOnly}> tickets</span></span>
              <div className={s.days}>
                {calendar.filter(d => days.includes(d.day)).map(({ day, label }) =>
                  <time key={day} dateTime={day}><Check size={12} aria-hidden /> {label}</time>)}
              </div>
            </li>)}
        </ul>
        {matching.length > pageSize && <div className={s.paging}>
          <button type="button" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
          <p role="status">{start + 1}–{Math.min(start + pageSize, matching.length)} of {matching.length}</p>
          <button type="button" disabled={start + pageSize >= matching.length} onClick={() => setPage(page + 1)}>Next</button>
        </div>}
      </> : <div className={s.empty}>
        <Ticket size={26} aria-hidden />
        <h3>{day || query ? 'No matching entrants' : 'No verified entries'}</h3>
        <p>{day || query ? 'Try another email or clear the filters.' : today < firstDay
          ? 'Entries open December 30 at midnight Pacific.' : 'Only verified emails with a ticket count toward the drawing.'}</p>
      </div>}
    </section>
  </div>
}
