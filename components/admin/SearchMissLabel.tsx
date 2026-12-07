/**
 * What a shopper searched for when nothing came back: the text when there was one,
 * otherwise the category (and/or location) they were browsing. A term is shown in full,
 * but wraps anywhere (it can be up to 100 characters with no spaces), so it never pushes
 * the other columns of the Missed searches tables off screen.
 */
export default function SearchMissLabel({
  query,
  category_slug,
  had_location,
}: {
  query: string | null;
  category_slug: string | null;
  had_location?: boolean;
}) {
  if (query) {
    return (
      <span className="block max-w-[320px] [overflow-wrap:anywhere] font-display font-bold text-[14px] text-[#253022]">
        &ldquo;{query}&rdquo;
      </span>
    );
  }
  const parts = [category_slug && `Category: ${category_slug}`, had_location && "near me"].filter(Boolean);
  return (
    <span className="font-body text-[13px] text-[#596155] italic">
      {parts.length > 0 ? parts.join(" · ") : "Browse with no filters"}
    </span>
  );
}
