"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { getSaveBusinessesHref } from "@/lib/join-now";

/** The home page's "Save Businesses" button, pointed at the right place for whoever is signed in. */
export default function SaveBusinessesLink({ className, children }: { className?: string; children: ReactNode }) {
  const { user } = useAuth();
  return (
    <Link href={getSaveBusinessesHref(user)} className={className}>
      {children}
    </Link>
  );
}
