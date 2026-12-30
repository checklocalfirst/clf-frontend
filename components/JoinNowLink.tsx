"use client";

import type { ReactNode } from "react";
import RoleAwareLink from "./RoleAwareLink";
import { savePlanIntent } from "@/lib/billing/planIntent";
import type { Plan } from "@/lib/billing/plans";

/** "Join" for a membership; hidden for people who can't have it (lib/join-now.ts). */
export default function JoinNowLink({
  className,
  children,
  audience = "local",
  plan,
}: {
  className?: string;
  children: ReactNode;
  /** "business" sends signed-out visitors to the business signup form. */
  audience?: "local" | "business";
  /** The business plan this button is for, already selected when signup asks for one. */
  plan?: Plan;
}) {
  return (
    <RoleAwareLink
      cta={audience === "business" ? "join-business" : "join-local"}
      className={className}
      onClick={plan && (() => savePlanIntent(plan))}
    >
      {children}
    </RoleAwareLink>
  );
}
