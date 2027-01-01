import Link from "next/link";
import type { Pagination } from "@/lib/api";
import { pageWindow } from "@/lib/search/paging";

const linkCls =
  "inline-flex items-center justify-center min-w-[44px] h-11 px-4 rounded-full border font-body font-bold text-[15px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a34]";
const idleCls = "border-border text-brown bg-white hover:border-forest";
const currentCls = "border-forest bg-forest text-white";
const disabledCls = "border-border text-brown opacity-40";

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
    <nav aria-label={label} className="flex items-center justify-center gap-3 pt-12 md:pt-16">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={`${linkCls} ${idleCls}`}>
          ← Previous
        </Link>
      ) : (
        <span className={`${linkCls} ${disabledCls}`} aria-hidden="true">
          ← Previous
        </span>
      )}

      <p className="md:hidden font-body text-[15px] text-brown">
        Page {page} of {totalPages}
      </p>
      <ol className="hidden md:flex items-center gap-2">
        {pageWindow(page, totalPages).map((n, i) =>
          n === "gap" ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 font-body text-[15px] text-brown">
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
