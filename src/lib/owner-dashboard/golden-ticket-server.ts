import 'server-only'
import { liveDatabase } from '../golden-ticket-database'
import { giveawayMode } from '../golden-ticket-window'
import { requireOwner, ownerDatabase, OwnerDashboardError } from './server'
import type { GoldenTicketReport } from './golden-ticket'

export async function loadGoldenTicketReport(): Promise<GoldenTicketReport> {
  await requireOwner()
  if (giveawayMode() !== 'live') throw new OwnerDashboardError(404)
  const config = liveDatabase()
  if (!config) throw new OwnerDashboardError(503)
  const { data, error } = await ownerDatabase(config).rpc('golden_ticket_report')
  if (error || !data?.asOf || !Array.isArray(data.entrants) || !Array.isArray(data.winners)) {
    throw new OwnerDashboardError(503)
  }
  return data
}
