"use client";

import type { ReactNode } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SidebarNav, { type NavLink } from "@/components/dashboard/SidebarNav";
import { NeedsAttentionProvider, useAdminNavCounts } from "@/components/admin/NeedsAttentionProvider";

const LINKS: NavLink[] = [
  { label: "Overview", href: "/admin" },
  { label: "Needs attention", href: "/admin/needs-attention" },
  { label: "Reviews", href: "/admin/reviews" },
  { label: "Businesses", href: "/admin/businesses" },
  { label: "Discounts", href: "/admin/discounts" },
  { label: "Analytics", href: "/admin/analytics" },
  { label: "Users", href: "/admin/users" },
  { label: "Services", href: "/admin/services" },
  { label: "Categories", href: "/admin/categories" },
  { label: "Search synonyms", href: "/admin/search-synonyms" },
  { label: "Missed searches", href: "/admin/search-misses" },
  { label: "Activity", href: "/admin/activity" },
];

/** The admin area's frame. Its NeedsAttentionProvider is the one needs-attention fetch for the nav and the pages. */
export default function AdminShell({ children }: { children: ReactNode }) {
  return (
    <NeedsAttentionProvider>
      <AdminFrame>{children}</AdminFrame>
    </NeedsAttentionProvider>
  );
}

function AdminFrame({ children }: { children: ReactNode }) {
  // Both badges come from the shared GET /admin/needs-attention. Reviews counts new
  // listings, photos and suggested edits (PLAN §14).
  const counts = useAdminNavCounts();
  const links = LINKS.map((link) =>
    link.href === "/admin/needs-attention"
      ? { ...link, badge: counts.needsAttention, badgeLabel: "to look at" }
      : link.href === "/admin/reviews"
        ? { ...link, badge: counts.reviewsPending, badgeLabel: "waiting" }
        : link
  );

  return (
    <>
      <Header />
      <main className="bg-[#faf8f5] min-h-[calc(100vh-96px)] px-4 md:px-16 py-10 md:py-14">
        <div className="max-w-[1280px] mx-auto flex flex-col md:flex-row gap-8 md:gap-12">
          <aside className="md:w-[220px] flex-shrink-0">
            <h1 className="font-display font-bold text-[13px] text-[#b7a78c] uppercase tracking-widest mb-4 px-4 md:px-0">
              Admin
            </h1>
            <SidebarNav links={links} />
          </aside>
          <div className="flex-1 min-w-0">{children}</div>
        </div>
      </main>
      <Footer />
    </>
  );
}
