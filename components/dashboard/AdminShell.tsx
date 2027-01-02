"use client";

import { useEffect, type ReactNode } from "react";
import Header from "@/components/Header";
import { CalendarDays, ChartColumn, FolderClosed, House, Images, MessageCircleQuestion, MessageSquare, NotebookPen, Search, SquareKanban, Store, Users, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import SidebarNav, { type NavLink } from "@/components/dashboard/SidebarNav";
import { NeedsAttentionProvider, useAdminNavCounts } from "@/components/admin/NeedsAttentionProvider";
import FindBox from "@/components/admin/FindBox";
import { PremiumProvider } from "@/components/admin/PremiumMark";
import { useAuth } from "@/lib/auth";
import { SEARCH_WORDS } from "@/components/admin/SearchWordsHeader";
import { TEAM_HOME } from "@/lib/accountAreas";
import { LOCAL_FEED_ON } from "@/lib/feed/posts";
import { getBoardCounts, onBoardChanged } from "@/lib/team/messageBoard";
import { useApiResource } from "@/lib/useApiResource";

const link = (Icon: LucideIcon, label: string, href: string, group?: string): NavLink => ({
  label,
  href,
  group,
  icon: <Icon aria-hidden size={20} strokeWidth={1.8} className="flex-shrink-0 text-[#6b7d67]" />,
});

const DAY_TO_DAY: NavLink[] = [
  link(SquareKanban, "Listings board", `${TEAM_HOME}/listings`, "Day to day"),
  link(MessageSquare, "Social media", `${TEAM_HOME}/social`, "Day to day"),
  link(CalendarDays, "Appointments", `${TEAM_HOME}/appointments`, "Day to day"),
];

const KEPT: NavLink[] = [
  link(FolderClosed, "Files", `${TEAM_HOME}/files`, "Files and notes"),
  link(NotebookPen, "Notes", `${TEAM_HOME}/notes`, "Files and notes"),
];

const LINKS: NavLink[] = [
  link(House, "Home", "/admin"),
  ...DAY_TO_DAY,
  ...KEPT,
  link(Store, "Businesses", "/admin/businesses", "Directory"),
  ...(LOCAL_FEED_ON ? [link(Images, "Local Feed", "/admin/feed", "Directory")] : []),
  link(Users, "People", "/admin/users", "Directory"),
  link(MessageCircleQuestion, "Pilot survey", "/admin/pilot-survey", "Directory"),
  link(ChartColumn, "Analytics", "/admin/analytics", "What shoppers do"),
  link(Search, "Search words", SEARCH_WORDS, "What shoppers do"),
];

/** What team accounts (staff and interns) see in the sidebar: only the team pages. */
const TEAM_LINKS: NavLink[] = [link(House, "Home", TEAM_HOME), ...DAY_TO_DAY, ...KEPT];

/** The link for the page that's open, or for the page it's part of: one business is under Businesses. */
export function currentLink(pathname: string): string {
  if (pathname === "/admin/search-synonyms" || pathname === "/admin/search-results") return SEARCH_WORDS;
  // The menu only has pages that lead to something to do (Tessa, 2026-12-30). These are linked from Businesses.
  if (/^\/admin\/(services|discounts|categories|activity)(\/|$)/.test(pathname)) return "/admin/businesses";
  const part = LINKS.filter(({ href }) => href !== "/admin").find(({ href }) => pathname.startsWith(`${href}/`));
  return part?.href ?? pathname;
}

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
    <Frame title="Admin" isAdmin links={links}>
      {children}
    </Frame>
  );
}

function Frame({ title, links, isAdmin = false, children }: { title: string; links: NavLink[]; isAdmin?: boolean; children: ReactNode }) {
  // Messages to tick, and for admins write-ups to OK. No badge if the count can't load.
  const { data: counts, refetch } = useApiResource(getBoardCounts);
  useEffect(() => onBoardChanged(refetch), [refetch]);
  const pathname = usePathname();
  // Home has two addresses, /admin and /admin/team; either one marks this menu's Home.
  const isHome = pathname === "/admin" || pathname === TEAM_HOME;
  const withCount = links.map((link) => (link.label === "Home" && counts ? { ...link, badge: counts.to_read + counts.drafts, badgeLabel: "to read" } : link));

  return (
    <>
      <Header />
      <main className="flex-1 bg-[#faf8f5] min-h-[calc(100vh-96px)] flex flex-col md:flex-row">
        <aside className="px-4 pt-6 md:w-[256px] 2xl:w-[300px] md:flex-shrink-0 md:pb-10 md:bg-[#fdfcfa] md:border-r md:border-[#dbe0d9]">
          <h1 className="font-display font-bold text-[13px] text-[#7a6a4d] px-3 mb-3">{title}</h1>
          <SidebarNav links={withCount} look="grouped" activeHref={isHome ? links[0].href : currentLink(pathname)} />
        </aside>
        <div className="flex-1 min-w-0 px-4 py-8 md:px-10 md:py-10">
          <div className="flex max-w-[1900px] flex-col gap-8">
            <FindBox isAdmin={isAdmin} menu={links} />
            <div className="min-w-0">{children}</div>
          </div>
        </div>
      </main>
    </>
  );
}
