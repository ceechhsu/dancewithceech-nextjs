"use client";

import "../../public/beatfirst-v2/notifications.css";
import { useEffect, useRef } from "react";
import { identityFromSession } from "./beatfirst-preview/progress";

export default function ChallengeBell({ user }: { user: unknown }) {
  const owner = identityFromSession({ user });
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!owner) return;
    let active = true;
    let dispose: (() => void) | undefined;
    void import("../../studio/notifications").then(({ mountNotifications }) => {
      if (active && root.current) {
        dispose = mountNotifications(root.current, owner, {
          // Studio is a standalone HTML document behind the /beat-first rewrite.
          open: id => window.location.assign(new URL("/beat-first#challenge=" + encodeURIComponent(id), window.location.origin)),
        }).destroy;
      }
    }).catch(() => {
      // The game and the rest of navigation remain usable if the chunk is offline.
    });
    return () => { active = false; dispose?.(); };
  }, [owner]);

  if (!owner) return null;
  return <div ref={root} className="bf-account" />;
}
