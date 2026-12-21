"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { TEAM_HOME, teamCanOpen } from "@/lib/accountAreas";

/**
 * Inside the admin area, keeps team accounts (staff and interns) on the team pages. Any other
 * admin page sends them to Team home. The API refuses those pages to team accounts too; this
 * just stops them landing on a page full of errors.
 */
export default function TeamGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const blocked = user?.accountType === "team" && !teamCanOpen(pathname);

  useEffect(() => {
    if (blocked) router.replace(TEAM_HOME);
  }, [blocked, router]);

  if (blocked) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#faf8f5]">
        <div className="w-8 h-8 border-2 border-[#dbe0d9] border-t-[#2c4a34] rounded-full animate-spin" />
      </div>
    );
  }
  return <>{children}</>;
}
