"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { ctaHref, type Cta } from "@/lib/join-now";

/**
 * A call to action pointed at the right place for whoever is signed in, or left out when it
 * doesn't apply to them (lib/join-now.ts decides). Until the session is read on the client,
 * it shows the signed-out version, which is what server rendering shows too.
 */
export default function RoleAwareLink({
  cta,
  className,
  onClick,
  children,
}: {
  cta: Cta;
  className?: string;
  onClick?: () => void;
  children: ReactNode;
}) {
  const { user } = useAuth();
  const href = ctaHref(cta, user);
  if (!href) return null;
  return (
    <Link href={href} className={className} onClick={onClick}>
      {children}
    </Link>
  );
}
