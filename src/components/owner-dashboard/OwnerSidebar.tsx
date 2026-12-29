/* Full document links preserve private-page isolation. */
/* eslint-disable @next/next/no-html-link-for-pages */
import { ChartNoAxesCombined, Activity, Gamepad2, AudioLines, ChevronDown, GraduationCap, LockKeyhole, ShieldCheck, Ticket, UsersRound } from 'lucide-react'
import { OWNER_CLASSES } from '@/lib/owner-dashboard/classes'
import styles from './Dashboard.module.css'
export default function OwnerSidebar({classId,website=false,goldenTicket=false,preview=false,groove=false,beatfirst=false,otherUsers=false}:{classId?:string;website?:boolean;goldenTicket?:boolean;preview?:boolean;groove?:boolean;beatfirst?:boolean;otherUsers?:boolean}) {
 const analytics=<a href="/admin/website" className={website?styles.current:undefined} aria-current={website?"page":undefined}><ChartNoAxesCombined size={17}/>Website Analytics</a>
 if(preview)return <aside className={styles.rail}>
   <a className={styles.brand} href="/groove">DANCE<span>WITH CEECH</span></a>
   <p className={styles.eyebrow}>Studio / Owner</p>
   <nav aria-label="Owner navigation">
    {analytics}
    <a href="/admin/groove" className={groove?styles.current:undefined} aria-current={groove?"page":undefined}><Gamepad2 size={17}/>Groove District</a>
    <a href="/groove"><Activity size={17}/>Open game</a>
    <a href="https://dancewithceech.com/admin"><LockKeyhole size={17}/>Live dashboard</a>
   </nav>
 </aside>
 return <aside className={styles.rail}><a className={styles.brand} href="/">DANCE<span>WITH CEECH</span></a><p className={styles.eyebrow}>Studio / Owner</p><nav aria-label="Owner navigation"><a href="/admin#accounts" className={!website&&!goldenTicket&&!groove&&!classId&&!otherUsers&&!beatfirst?styles.current:undefined}><Activity size={17}/>Account activity</a>{analytics}
   <a href="/admin/golden-ticket" className={goldenTicket?styles.current:undefined} aria-current={goldenTicket?"page":undefined}><Ticket size={17}/>Golden Ticket</a>
   <a href="/admin/beatfirst" className={beatfirst?styles.current:undefined} aria-current={beatfirst?"page":undefined}><AudioLines size={17}/>BeatFirst</a><a href="/admin/groove" className={groove?styles.current:undefined} aria-current={groove?"page":undefined}><Gamepad2 size={17}/>Groove District</a><a href="/admin#coverage"><ShieldCheck size={17}/>Data &amp; privacy</a><details className={styles.classGroup} open={!!classId}><summary><GraduationCap size={17}/><span>Classes</span><ChevronDown size={14}/></summary><div className={styles.classLinks}>{OWNER_CLASSES.map(c=><a key={c.id} href={`/admin/classes/${c.id}`} className={classId===c.id?styles.current:undefined} aria-current={classId===c.id?'page':undefined}>{c.name}</a>)}</div></details><a href="/admin/other-users" className={otherUsers?styles.current:undefined} aria-current={otherUsers?'page':undefined}><UsersRound size={17}/>Other users</a><a href="/profile"><LockKeyhole size={17}/>My profile</a></nav><div className={styles.railFoot}><LockKeyhole size={17}/><p>Private workspace<span>Owner access only</span></p></div></aside>
}
