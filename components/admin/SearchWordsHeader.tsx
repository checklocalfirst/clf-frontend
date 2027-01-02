"use client";

import Banner from "@/components/admin/look/Banner";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Where "Search words" in the menu opens. */
export const SEARCH_WORDS = "/admin/search-misses";

const PAGES = [
  { label: "Missed searches", href: SEARCH_WORDS },
  { label: "Did they find it?", href: "/admin/search-results" },
  { label: "Synonyms", href: "/admin/search-synonyms" },
];

/** The top of the search pages: what shoppers couldn't find, what their searches led to, and the synonyms that fix them. */
export default function SearchWordsHeader() {
  const pathname = usePathname();
  return (
    <div className="flex flex-col gap-4">
      <Banner compact title="Search Words" script="What is Reno looking for?" photos={["/membership/the-nest-inside.jpg"]} focus="50% 60%" />
      <nav aria-label="Search words" className="flex gap-1 overflow-x-auto border-b border-[#dbe0d9]">
        {PAGES.map(({ label, href }) => (
          <Link
            key={href}
            href={href}
            aria-current={pathname === href ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 font-display font-bold text-[14px] transition-colors ${
              pathname === href ? "border-[#2c4a34] text-[#253022]" : "border-transparent text-[#596155] hover:text-[#253022]"
            }`}
          >
            {label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
