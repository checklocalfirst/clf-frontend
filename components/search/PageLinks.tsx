import Link from "next/link";
import type { Pagination } from "@/lib/api";
import { pageWindow } from "@/lib/search/paging";

const linkCls =
  "inline-flex items-center justify-center min-w-[40px] h-10 px-3 rounded-[8px] border font-display font-bold text-[13px] uppercase transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a34]";
const idleCls = "border-[#dbe0d9] text-[#423926] bg-white hover:border-[#2c4a34]";
const currentCls = "border-[#2c4a34] bg-[#2c4a34] text-white";
const disabledCls = "border-[#dbe0d9] text-[#423926] opacity-40";

/**
 * Previous / numbered pages / Next for a paged list, as plain links, so each page has its
 * own URL and Back returns to it. Phones get "Page 2 of 5" in place of the numbers.
 * Renders nothing when everything fits on one page.
 */
export default function PageLinks({
  pagination,
  hrefFor,
  label,
}: {
  pagination: Pagination;
  hrefFor: (page: number) => string;
  /** Names the navigation landmark, e.g. "Search results pages". */
  label: string;
}) {
  const { page, totalPages } = pagination;
  if (totalPages <= 1) return null;

  return (
    <nav aria-label={label} className="flex items-center justify-center gap-3 pt-6 md:pt-8">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={`${linkCls} ${idleCls}`}>
          ← Previous
        </Link>
      ) : (
        <span className={`${linkCls} ${disabledCls}`} aria-hidden="true">
          ← Previous
        </span>
      )}

      <p className="md:hidden font-body text-[13px] text-[#596155]">
        Page {page} of {totalPages}
      </p>
      <ol className="hidden md:flex items-center gap-2">
        {pageWindow(page, totalPages).map((n, i) =>
          n === "gap" ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 font-body text-[14px] text-[#596155]">
              …
            </li>
          ) : (
            <li key={n}>
              <Link
                href={hrefFor(n)}
                aria-label={`Page ${n}`}
                aria-current={n === page ? "page" : undefined}
                className={`${linkCls} ${n === page ? currentCls : idleCls}`}
              >
                {n}
              </Link>
            </li>
          )
        )}
      </ol>

      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={`${linkCls} ${idleCls}`}>
          Next →
        </Link>
      ) : (
        <span className={`${linkCls} ${disabledCls}`} aria-hidden="true">
          Next →
        </span>
      )}
    </nav>
  );
}
