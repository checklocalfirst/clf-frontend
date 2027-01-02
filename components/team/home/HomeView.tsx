"use client";

import { Bunting } from "@/components/admin/look/art";
import { BannerNumbers } from "@/components/admin/look/cards";
import { getAdminStats } from "@/lib/admin/stats";
import { useAuth } from "@/lib/auth";
import { useApiResource } from "@/lib/useApiResource";
import AtAGlance, { total } from "./AtAGlance";
import MostActive from "./MostActive";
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
      {isAdmin ? <AdminTop /> : (
        <>
          <Greeting />
          <TeamWaiting />
        </>
      )}
      <Bunting />
      <div id="messages" className="flex flex-col gap-6 scroll-mt-24">
        <TeamToday />
      </div>
      {isAdmin && <MostActive />}
    </div>
  );
}

/** One load of the numbers, for the banner and for "How We're Growing". */
function AdminTop() {
  const stats = useApiResource(getAdminStats);
  return (
    <>
      <Greeting>
        {stats.data && (
          <BannerNumbers
            numbers={[
              { value: stats.data.businesses.premium + stats.data.businesses.basic, label: "local businesses" },
              { value: total(stats.data.newLastWeek), label: "new this week" },
              { value: stats.data.visits.lastWeek, label: "visits this week" },
            ]}
          />
        )}
      </Greeting>
      <AdminWaiting />
      <AtAGlance {...stats} />
    </>
  );
}
