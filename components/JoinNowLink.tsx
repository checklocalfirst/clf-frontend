"use client";

import type { ReactNode } from "react";
import RoleAwareLink from "./RoleAwareLink";

/** "Join" for a membership; hidden for people who can't have it (lib/join-now.ts). */
export default function JoinNowLink({
  className,
  children,
  audience = "local",
}: {
  className?: string;
  children: ReactNode;
  /** "business" sends signed-out visitors to the business signup form. */
  audience?: "local" | "business";
}) {
  return (
    <RoleAwareLink cta={audience === "business" ? "join-business" : "join-local"} className={className}>
      {children}
    </RoleAwareLink>
  );
}
