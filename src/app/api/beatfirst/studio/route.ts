import { auth } from '@/auth'
import { beatFirstAccountsEnabled, beatFirstStudioEnabled } from '@/lib/beatfirst-engagement-config'
import { createStudioHandlers } from '@/lib/beatfirst-studio-service'
import { getStudioStore } from '@/lib/beatfirst-studio-store'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const handlers = createStudioHandlers({
  getSession: () => auth(),
  getStore: getStudioStore,
  isEnabled: () => beatFirstStudioEnabled() && beatFirstAccountsEnabled(),
})

export const GET = handlers.GET
export const POST = handlers.POST
