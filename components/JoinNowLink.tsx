"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { getJoinNowHref } from "@/lib/join-now";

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
  const { user } = useAuth();
  return (
    <Link href={getJoinNowHref(user, audience)} className={className}>
      {children}
    </Link>
  );
}
