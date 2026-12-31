"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SidebarNav from "@/components/dashboard/SidebarNav";
import { LOCAL_FEED_ON } from "@/lib/feed/posts";
import { ibmPlexSans } from "@/lib/plexSans";
import "@/components/listing/signup-look.css";

const LINKS = [
  { label: "Overview", href: "/dashboard" },
  { label: "Preview Listing", href: "/dashboard/me" },
  // Profile and Services now live in the listing wizard (old URLs redirect there).
  { label: "Your Listing", href: "/dashboard/listing" },
  { label: "Photos", href: "/dashboard/photos" },
  { label: "Shops & Brands", href: "/dashboard/where-to-find" },
  ...(LOCAL_FEED_ON ? [{ label: "Local Feed", href: "/dashboard/feed" }] : []),
  { label: "Discounts", href: "/dashboard/discounts" },
  { label: "Redemptions", href: "/dashboard/discounts/redemptions" },
  { label: "Analytics", href: "/dashboard/analytics" },
  { label: "Billing", href: "/dashboard/billing" },
];

export default function DashboardShell({ children }: { children: ReactNode }) {
  // The listing wizard is one task per screen, so it gets the full width without the
  // sidebar, and the same look as the sign-up steps before it.
  const focused = usePathname().startsWith("/dashboard/listing");
  return (
    <div className={focused ? `signup-look ${ibmPlexSans.variable} flex-1 flex flex-col` : "contents"}>
      <Header />
      <main className="bg-[#faf8f5] min-h-[calc(100vh-96px)] px-4 md:px-16 py-10 md:py-14">
        <div className="max-w-[1200px] mx-auto flex flex-col md:flex-row gap-8 md:gap-12">
          {!focused && (
            <aside className="md:w-[220px] flex-shrink-0">
              <h1 className="font-display font-bold text-[13px] text-[#b7a78c] uppercase tracking-widest mb-4 px-4 md:px-0">
                Business Dashboard
              </h1>
              <SidebarNav links={LINKS} />
            </aside>
          )}
          <div className="flex-1 min-w-0">{children}</div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
