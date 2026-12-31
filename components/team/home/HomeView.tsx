"use client";

import { useAuth } from "@/lib/auth";
import AdminNumbers from "./AdminNumbers";
import { AdminWaiting, TeamWaiting } from "./Waiting";
import TeamToday from "./TeamToday";
import Greeting from "./Greeting";

/**
 * Home, for admins (/admin) and team accounts (/admin/team): what's waiting on you, then the
 * team's messages and to-do lists. Admins also get the numbers. It took over Overview and
 * Team home (Tessa, 2026-12-30).
 */
export default function HomeView() {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  return (
    <div className="flex flex-col gap-8">
      <Greeting />
      {isAdmin ? <AdminWaiting /> : <TeamWaiting />}
      {isAdmin && <AdminNumbers />}
      <div id="messages" className="flex flex-col gap-6 scroll-mt-24 max-w-[1000px]">
        <TeamToday />
      </div>
    </div>
  );
}
