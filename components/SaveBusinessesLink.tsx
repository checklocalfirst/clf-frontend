"use client";

import type { ReactNode } from "react";
import RoleAwareLink from "./RoleAwareLink";

/** The home page's "Save Businesses" button, pointed at the right place for whoever is signed in. */
export default function SaveBusinessesLink({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <RoleAwareLink cta="save-businesses" className={className}>
      {children}
    </RoleAwareLink>
  );
}
