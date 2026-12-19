import { redirect } from 'next/navigation'
import { loadBeatFirstReport } from '@/lib/owner-dashboard/beatfirst-server'
import { OwnerDashboardError } from '@/lib/owner-dashboard/server'
import OwnerSidebar from '@/components/owner-dashboard/OwnerSidebar'
import BeatFirstActivity from '@/components/owner-dashboard/BeatFirstActivity'
import BeatFirstReport from '@/components/owner-dashboard/BeatFirstReport'
import styles from '@/components/owner-dashboard/Dashboard.module.css'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'BeatFirst activity | Dance With Ceech', robots: { index:false, follow:false } }

export default async function Page() {
  let data
  try { data = await loadBeatFirstReport() }
  catch (e) {
    if (e instanceof OwnerDashboardError) redirect('/admin')
    return <main className="p-8"><h1>BeatFirst activity is unavailable</h1><p>We couldn’t load all saved rounds.</p><a href="/admin/beatfirst">Try again</a></main>
  }
  return <div className={styles.shell}><OwnerSidebar beatfirst/><main className={styles.main}><BeatFirstActivity report={data.activity} asOf={data.asOf}/>
    <details className="my-8 mx-auto max-w-[1210px]"><summary className="cursor-pointer py-3">Saved score history</summary>
      <BeatFirstReport data={{asOf:data.asOf,players:data.players,directoryAvailable:data.directoryAvailable}}/></details></main></div>
}
