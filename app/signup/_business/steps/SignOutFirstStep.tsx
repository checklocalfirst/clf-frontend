"use client";

import { useState } from "react";
import StepActions from "@/components/listing/ui/StepActions";

/**
 * Shown to a signed-in admin or shopper who opens the business signup. Each business gets
 * its own login, so they sign out here and the signup starts. At the end, this device is
 * signed in as the new business, ready to build its listing.
 */
export default function SignOutFirstStep({
  email,
  home,
  onSignOut,
}: {
  email: string | null;
  /** Their own home, for "Cancel". */
  home: string;
  onSignOut: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await onSignOut();
        } finally {
          setBusy(false);
        }
      }}
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-3 font-body text-[15px] text-[#423926] leading-relaxed">
        <p>
          You&apos;re signed in{email ? <> as <strong className="wrap-anywhere">{email}</strong></> : null}. Each business gets
          its own login, so sign out to sign one up.
        </p>
        <p>When the signup is done, this device stays signed in as the new business so it can start on its listing.</p>
      </div>
      <StepActions
        label="Sign out and continue"
        busyLabel="Signing out…"
        busy={busy}
        secondary={{ label: "Cancel", href: home }}
      />
    </form>
  );
}
