/* Full document navigation keeps owner data separate from marketing scripts. */

import GoogleLogin from '@/components/attendance/GoogleLogin'
import OwnerSidebar from '@/components/owner-dashboard/OwnerSidebar'
import base from '@/components/owner-dashboard/Dashboard.module.css'
import { OwnerDashboardError } from '@/lib/owner-dashboard/server'
import { loadGoldenTicketReport } from '@/lib/owner-dashboard/golden-ticket-server'
import GoldenTicketPanel from './GoldenTicketPanel'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Golden Ticket | Dance With Ceech', robots: { index: false, follow: false } }

export default async function GoldenTicketPage() {
  let report
  try {
    report = await loadGoldenTicketReport()
  } catch (error) {
    const status = error instanceof OwnerDashboardError ? error.status : 503
    return <main className="mx-auto max-w-xl px-6 py-24">
      <h1 className="mb-4 text-3xl">Golden Ticket</h1>
      {status === 401 || status === 403
        ? <><p className="mb-5">Only the owner can see the drawing records.</p><GoogleLogin returnTo="/admin/golden-ticket" /></>
        : <p>We couldn’t load the drawing records. <a href="/admin/golden-ticket" className="underline">Try again</a></p>}
    </main>
  }
  return <div className={base.shell}>
    <OwnerSidebar goldenTicket />
    <main className={base.main}><GoldenTicketPanel report={report} /></main>
  </div>
}
