export type GoldenTicketReport = {
  asOf: string
  drawnAt: string | null
  entrants: { email: string, days: string[], lastClaimAt: string }[]
  winners: { place: number, email: string, sentAt: string | null }[]
}
