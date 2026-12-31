"use client";

import { useEffect, type ReactNode } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SidebarNav, { type NavLink } from "@/components/dashboard/SidebarNav";
import { NeedsAttentionProvider, useAdminNavCounts } from "@/components/admin/NeedsAttentionProvider";
import { PremiumProvider } from "@/components/admin/PremiumMark";
import { useAuth } from "@/lib/auth";
import { TEAM_HOME } from "@/lib/accountAreas";
import { LOCAL_FEED_ON } from "@/lib/feed/posts";
import { getBoardCounts, onBoardChanged } from "@/lib/team/messageBoard";
import { useApiResource } from "@/lib/useApiResource";

const LINKS: NavLink[] = [
  { label: "Overview", href: "/admin" },
  { label: "Team home", href: TEAM_HOME },
  { label: "Listings board", href: `${TEAM_HOME}/listings` },
  { label: "Social media planner", href: `${TEAM_HOME}/social` },
  { label: "Appointments", href: `${TEAM_HOME}/appointments` },
  { label: "Businesses", href: "/admin/businesses" },
  ...(LOCAL_FEED_ON ? [{ label: "Local Feed", href: "/admin/feed" }] : []),
  { label: "Discounts", href: "/admin/discounts" },
  { label: "Analytics", href: "/admin/analytics" },
  { label: "Users", href: "/admin/users" },
  { label: "Services", href: "/admin/services" },
  { label: "Categories", href: "/admin/categories" },
  { label: "Search synonyms", href: "/admin/search-synonyms" },
  { label: "Missed searches", href: "/admin/search-misses" },
  { label: "Activity", href: "/admin/activity" },
];

/** What team accounts (staff and interns) see in the sidebar: only the team pages. */
const TEAM_LINKS: NavLink[] = [
  { label: "Team home", href: TEAM_HOME },
  { label: "Listings board", href: `${TEAM_HOME}/listings` },
  { label: "Social media planner", href: `${TEAM_HOME}/social` },
  { label: "Appointments", href: `${TEAM_HOME}/appointments` },
];

/**
 * The admin area's frame. Its NeedsAttentionProvider is the one needs-attention fetch for the
 * nav and the pages. Team accounts get a smaller frame without it: that data is admin-only.
 */
export default function AdminShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.accountType === "team") {
    return (
      <PremiumProvider>
        <Frame title="Team" links={TEAM_LINKS}>
          {children}
        </Frame>
      </PremiumProvider>
    );
  }
  return (
    <NeedsAttentionProvider>
      <PremiumProvider>
        <AdminFrame>{children}</AdminFrame>
      </PremiumProvider>
    </NeedsAttentionProvider>
  );
}

function AdminFrame({ children }: { children: ReactNode }) {
  // From the shared GET /admin/needs-attention: new listings, photos and suggested edits
  // waiting on the board's Approve tab (it took over Reviews and Needs attention, 2026-12-21).
  const counts = useAdminNavCounts();
  const links = LINKS.map((link) =>
    link.href === `${TEAM_HOME}/listings` ? { ...link, badge: counts.reviewsPending, badgeLabel: "to approve" } : link
  );

  return (
    <Frame title="Admin" links={links}>
      {children}
    </Frame>
  );
}

function Frame({ title, links, children }: { title: string; links: NavLink[]; children: ReactNode }) {
  // Messages to tick, and for admins write-ups to OK. No badge if the count can't load.
  const { data: counts, refetch } = useApiResource(getBoardCounts);
  useEffect(() => onBoardChanged(refetch), [refetch]);
  const withCount = links.map((link) => (link.href === TEAM_HOME && counts ? { ...link, badge: counts.to_read + counts.drafts, badgeLabel: "to read" } : link));

  return (
    <>
      <Header />
      <main className="bg-[#faf8f5] min-h-[calc(100vh-96px)] px-4 md:px-16 py-10 md:py-14">
        <div className="max-w-[1280px] mx-auto flex flex-col md:flex-row gap-8 md:gap-12">
          <aside className="md:w-[220px] flex-shrink-0">
            <h1 className="font-display font-bold text-[13px] text-[#b7a78c] uppercase tracking-widest mb-4 px-4 md:px-0">
              {title}
            </h1>
            <SidebarNav links={withCount} />
          </aside>
          <div className="flex-1 min-w-0">{children}</div>
        </div>
      </main>
      <Footer />
    </>
  );
}
