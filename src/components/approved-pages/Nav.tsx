"use client";

import { useEffect, useState } from "react";
import { getSession } from "next-auth/react";
import { canSeeAttendance } from "@/lib/attendance/navigation";
import Link from "next/link";
import SiteLogo from "@/components/SiteLogo";
import GrooveNavLink from "@/components/GrooveNavLink";
import ShopNavLink from "@/components/ShopNavLink";
import LessonNavLinks from "@/components/LessonNavLinks";
import MobileMenu from "@/components/approved-pages/MobileMenu";
import ChallengeBell from "@/components/ChallengeBell";
import UserMenu from "@/components/UserMenu";
import SignInButton from "@/components/SignInButton";
import LearnFreeMenu from "@/components/approved-pages/LearnFreeMenu";
import styles from "@/components/Navigation.module.css";
import useArcheryNavigation from "@/components/attendance/useArcheryNavigation";

type NavUser = {
  name?: string | null;
  email?: string | null;
  image?: string | null;
  googleSub?: string | null;
  googleEmailVerified?: boolean;
};

type Props = {
  user?: NavUser | null;
  position?: "fixed" | "sticky";
  accountsEnabled?: boolean;
};

export default function Nav({ user: initialUser, position = "fixed", accountsEnabled = true }: Props = {}) {
  const [sessionUser, setUser] = useState<NavUser | null>(initialUser ?? null);
  const user = accountsEnabled ? sessionUser : null;
  useEffect(() => {
    // Older routes use their own main wrappers; make the shared skip link work
    // without changing article content or replacing an existing target.
    const main = document.querySelector<HTMLElement>("main");
    if (main && !document.getElementById("main-content")) main.id = "main-content";
    if (main && !main.hasAttribute("tabindex")) main.tabIndex = -1;
    if (!accountsEnabled) return;
    let active = true;
    const refresh = () => { void getSession().then(session => {
      if (active) setUser(session?.user ?? null);
    }).catch(() => { if (active) setUser(null); }); };
    refresh();
    window.addEventListener('focus', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); };
  }, [accountsEnabled]);
  const showAttendance = canSeeAttendance(user);
  const archeryHref = useArcheryNavigation(user?.email);
  return (
    <nav aria-label="Main navigation" className={`${styles.navigation} ${position === "sticky" ? "sticky" : "fixed"} top-0 left-0 right-0 z-50 flex items-center justify-between gap-1 px-2 min-[380px]:gap-3 min-[380px]:px-4 py-3 sm:px-6`} style={{ backgroundColor: "var(--background)", borderBottom: "1px solid #1f1f1f" }}>
      <SiteLogo />
      {/* Desktop nav links */}
      <div className="ml-auto hidden xl:flex items-center gap-3 2xl:gap-5 text-sm whitespace-nowrap" style={{ color: "var(--muted)" }}>
        <LessonNavLinks className="hover:text-white transition-colors" />
        <LearnFreeMenu />
        <GrooveNavLink />
        <Link href="/about" prefetch={false} className="hover:text-white transition-colors">About Ceech</Link>
        <ShopNavLink />
        {/* Fresh document applies attendance permissions and unloads marketing scripts. */}
        {showAttendance && <a href="/attendance/instructor" className="inline-flex min-h-11 items-center font-semibold text-blue-300 hover:text-white">Attendance</a>}
        {archeryHref && <a href={archeryHref} className="inline-flex min-h-11 items-center font-semibold text-blue-300 hover:text-white">Archery</a>}
        <Link href="/private-lessons#booking" prefetch={false} className={styles.booking}>Book a Free Call</Link>
      </div>
      <ChallengeBell user={user} />
      {accountsEnabled && <div className="hidden text-xs xl:block">
        {user ? (
          <UserMenu name={user.name} email={user.email} image={user.image} />
        ) : (
          <SignInButton />
        )}
      </div>}
      {/* Mobile: fluid hamburger menu */}
      <MobileMenu user={user} showAttendance={showAttendance} archeryHref={archeryHref} accountsEnabled={accountsEnabled} />
    </nav>
  );
}
