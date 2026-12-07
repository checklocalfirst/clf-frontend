import type { ReactNode } from "react";

/**
 * A link to a listing's public page, for its owner or an admin, who may have just changed
 * the listing. A full page load rather than a next/link <Link>: the browser keeps pages
 * Next prefetched or showed for up to five minutes (staleTimes.static), so a client-side
 * move could show the listing as it was before the change. The page itself is rebuilt on
 * the server as soon as the change is saved (lib/listing/revalidation.ts).
 */
export default function PublicListingLink({
  slug,
  className,
  children,
}: {
  slug: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <a href={`/businesses/${encodeURIComponent(slug)}`} className={className}>
      {children}
    </a>
  );
}
