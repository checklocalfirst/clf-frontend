"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface NavLink {
  label: string;
  href: string;
  /** Optional count shown as a pill, e.g. items waiting. Hidden when 0 or missing. */
  badge?: number | null;
  /** Read after the count by screen readers, e.g. "waiting". Defaults to "to look at". */
  badgeLabel?: string;
}

export default function SidebarNav({ links }: { links: NavLink[] }) {
  const pathname = usePathname();

  return (
    <nav className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
      {links.map(({ label, href, badge, badgeLabel = "to look at" }) => {
        const active = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            className={`whitespace-nowrap font-display font-bold text-[13px] uppercase px-4 py-3 rounded-[8px] transition-colors ${
              active
                ? "bg-[#2c4a34] text-white"
                : "text-[#596155] hover:bg-[#f0f5ee] hover:text-[#253022]"
            }`}
          >
            {label}
            {badge ? (
              <span
                className={`ml-2 inline-flex min-w-[20px] justify-center rounded-full px-[6px] py-[1px] text-[11px] tabular-nums ${
                  active ? "bg-white text-[#2c4a34]" : "bg-[#2c4a34] text-white"
                }`}
              >
                {badge}
                <span className="sr-only"> {badgeLabel}</span>
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
