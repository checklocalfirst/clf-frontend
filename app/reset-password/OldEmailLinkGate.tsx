"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { authHeadingCls, submitCls } from "@/components/AuthPage";
import { readOldEmailLink, type OldEmailLink } from "./oldLink";
import { rememberEmailForNewLink } from "./password";

/**
 * Shows the reset page (`children`) unless it was opened from an old email's link (see
 * oldLink.ts), which can't work any more: then it says so and offers a new link, with the
 * email filled in when the old link carried one. The old token is removed from the address
 * bar and history either way.
 */
export default function OldEmailLinkGate({ children }: { children: ReactNode }) {
  const [oldLink, setOldLink] = useState<OldEmailLink | null>(null);

  // The hash only exists in the browser, so it's read after the first render.
  useEffect(() => {
    const found = readOldEmailLink(window.location.hash);
    if (!found) return;
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the hash is client-only; reading it during render would cause a hydration mismatch
    setOldLink(found);
  }, []);

  if (!oldLink) return <>{children}</>;
  return (
    <div role="status" className="flex flex-col items-center gap-4 text-center">
      <h1 className={authHeadingCls}>This Link Is From an Older Email</h1>
      <p className="font-body text-[14px] text-[#596155]">Request a new one, and use the link or code in that email.</p>
      <Link href="/forgot-password" onClick={() => rememberEmailForNewLink(oldLink.email)} className={submitCls}>
        Request a new link
      </Link>
    </div>
  );
}
