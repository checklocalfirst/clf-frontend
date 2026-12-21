import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ListingPhotoPlaceholder from "@/components/listing/ListingPhotoPlaceholder";
import StoredPhoto from "@/components/photos/StoredPhoto";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchBar from "@/components/SearchBar";
import CategoryNav, { type CategoryTile } from "@/components/search/CategoryNav";
import NearbyControls from "@/components/search/NearbyControls";
import PageLinks from "@/components/search/PageLinks";
import type { Pagination } from "@/lib/api";
import { parseNearby, type Nearby } from "@/lib/search/nearby";
import { paginate, parsePage, resultCountLabel, searchHref } from "@/lib/search/paging";
import { placeLine } from "@/lib/listing/address";
import {
  getCategories,
  getEnrichedBusinesses,
  isNewBusiness,
  searchBusinesses,
  withCardExtras,
  type CardPhoto,
  type Category,
  type SearchResult,
  formatMiles,
} from "@/lib/directory";

export const metadata: Metadata = {
  title: "Browse Local Businesses",
  description:
    "Search and browse independently owned businesses in Reno, NV by category — clothing, home decor, gifts, art, jewelry, plants, sustainable goods, beauty, and more.",
  alternates: { canonical: "/search" },
};

const COPY = {
  allBusinessesLabel: "All Businesses",
  nearYouHeading: "Businesses Near You",
  nearAreaHeading: (area: string) => `Businesses Near ${area}`,
  nearbyNote: (miles: number, place: string) =>
    `Within ${miles} miles of ${place}. Online-only businesses aren\u2019t listed here, and farmers\u2019 market sellers show up while the market is open.`,
  yourLocation: "you",
  searchEverywhere: "Search everywhere instead",
  allBusinessesHeading: "All Businesses",
  uncategorizedLabel: "Uncategorized",
  noDescriptionFallback: "No description yet.",
  relatedResultsLabel: "Related results",
  didYouMeanPrefix: "Did you mean",
  noMatchesHeading: (query: string) => `No matches for \u201c${query}\u201d`,
  noMatchesHint: "Try different or fewer words, or browse a category above.",
  emptyCategoryHint: "No businesses in this category yet. Try another category above.",
  noneNearbyHint: (miles: number, place: string) => `Nothing within ${miles} miles of ${place} yet. Try a bigger distance.`,
  suggestionsHeading: "You might like",
  correctedQueryPrefix: "Showing results for",
  // Searching from a category page searches every category (the box doesn't keep the filter).
  categorySearchPlaceholder: "Search all categories...",
  resultsPagesLabel: "Search results pages",
};

/** How many businesses to suggest when a search finds nothing (the API sends up to 50). */
const MAX_SUGGESTIONS = 6;

/** The heading's anchor: page links jump here, past the search box and categories. */
const RESULTS_ID = "results";

// `current` marks the page being shown: the category being browsed, or "All Businesses"
// when nothing narrows the list.
// A location filter stays on from one category to the next.
function buildCategoryTiles(categories: Category[], current: string | null, nearby: Nearby | undefined): CategoryTile[] {
  return [
    { label: COPY.allBusinessesLabel, slug: null, href: searchHref({ nearby }), current: current === "" },
    ...categories.map((c) => ({
      label: c.name,
      slug: c.slug,
      href: searchHref({ category: c.slug, nearby }),
      current: current === c.slug,
    })),
  ];
}

const BR_TAG_PATTERN = /<br\s*\/?>/gi;

function stripBrTags(text: string): string {
  return text.replace(BR_TAG_PATTERN, " ").trim();
}

// Card previews show only the first sentence so a business with a long description
// doesn't stretch its card taller than the others — line-clamp then caps height in
// case that one sentence is itself long enough to wrap onto extra lines.
function firstSentence(text: string): string {
  const stripped = stripBrTags(text);
  const match = stripped.match(/^[^.!?]*[.!?]/);
  return match ? match[0].trim() : stripped;
}

/** "Reno, NV · 2.4 mi", with whichever of the two the card has. */
function whereLine(card: Pick<ResultCard, "location" | "distanceMiles">): string {
  return [card.location, card.distanceMiles != null ? formatMiles(card.distanceMiles) : null].filter(Boolean).join(" · ");
}

interface ResultCard {
  name: string;
  category: string;
  /** "Reno, NV" or "Online"; null when the business has no location to show. */
  location: string | null;
  description: string;
  photo: CardPhoto | null;
  isNew: boolean;
  href: string;
  distanceMiles?: number;
  addressLabel?: string;
  /** From the business's `has_photos_in_review`: picks the placeholder's wording. */
  photosInReview: boolean;
}

interface SearchView {
  /** The API's paging for this view (the "All Businesses" list is paged here instead). */
  pagination: Pagination;
  cards: ResultCard[];
  // match_quality "partial" results, shown under a "Related results" divider
  relatedCards: ResultCard[];
  // Only when a search with input came back empty
  fallback?: { didYouMean: string | null; cards: ResultCard[] };
  // Set when a text search was auto-corrected (e.g. "blankit" → "blanket")
  correctedQuery?: string;
}

async function toResultCards(results: SearchResult[]): Promise<ResultCard[]> {
  // The API sends each business's photo and categories with the results (an older API
  // doesn't; withCardExtras then asks per business). The badge is the business's own
  // primary category, not the matched service's: business_categories is what the
  // category filter actually uses.
  const businesses = await withCardExtras(results.map((r) => r.business));

  return results.map(({ bestMatch, distance_miles }, i) => {
    const business = businesses[i];
    return {
      name: business.name,
      category: business.categories[0]?.name ?? COPY.uncategorizedLabel,
      location: placeLine(business),
      description: business.description ?? bestMatch.name,
      photo: business.primary_photo,
      isNew: isNewBusiness(business.created_at),
      href: `/businesses/${business.slug}`,
      distanceMiles: distance_miles,
      addressLabel: business.address_label?.trim() || undefined,
      photosInReview: business.has_photos_in_review === true,
    };
  });
}

async function getSearchView(
  query: string,
  category: string,
  nearby: Nearby | undefined,
  page: number
): Promise<SearchView> {
  // Distance filtering only exists on /search, so a location fix routes through the
  // same path as a text/category search, even with neither of those actually set.
  if (query || category || nearby) {
    const { data: results, pagination, fallback, corrected_query } = await searchBusinesses(
      query,
      category,
      page,
      nearby && { lat: nearby.lat, lng: nearby.lng, radiusMiles: nearby.miles }
    );

    // Results arrive all_words-first. Only split when there's at least one full match to
    // sit above the divider — if every result is partial, a divider on top says nothing.
    const firstPartial = results.findIndex((r) => r.match_quality === "partial");
    const splitAt = firstPartial > 0 ? firstPartial : results.length;

    const [cards, relatedCards, fallbackCards] = await Promise.all([
      toResultCards(results.slice(0, splitAt)),
      toResultCards(results.slice(splitAt)),
      fallback ? toResultCards(fallback.businesses.slice(0, MAX_SUGGESTIONS)) : Promise.resolve([]),
    ]);

    return {
      pagination,
      cards,
      relatedCards,
      fallback: fallback && { didYouMean: fallback.did_you_mean, cards: fallbackCards },
      correctedQuery: corrected_query?.trim() || undefined,
    };
  }

  // GET /businesses returns every listing at once: show it a page at a time, like search.
  const { data: businesses, pagination } = paginate(await getEnrichedBusinesses(), page);
  const cards = businesses.map((b) => ({
    name: b.name,
    category: b.categoryNames[0] ?? COPY.uncategorizedLabel,
    location: placeLine(b),
    description: b.description ?? COPY.noDescriptionFallback,
    photo: b.primary_photo,
    isNew: b.isNew,
    href: `/businesses/${b.slug}`,
    addressLabel: b.address_label?.trim() || undefined,
    photosInReview: b.has_photos_in_review === true,
  }));
  return { pagination, cards, relatedCards: [] };
}

/** The page's h1: what is being shown, or that a search found nothing. */
function resultsHeading(query: string, total: number, categoryName: string | null, nearby: Nearby | undefined): string {
  if (query) return total > 0 ? `Results for \u201c${query}\u201d` : COPY.noMatchesHeading(query);
  if (categoryName) return categoryName;
  if (nearby) return nearby.area ? COPY.nearAreaHeading(nearby.area.name) : COPY.nearYouHeading;
  return COPY.allBusinessesHeading;
}

/** "Midtown Reno", or "you" for the shopper's own location. */
function placeName(nearby: Nearby): string {
  return nearby.area?.name ?? COPY.yourLocation;
}

/** What to try next when nothing was found. */
function emptyHint(query: string, category: string, nearby: Nearby | undefined): string {
  if (nearby) return COPY.noneNearbyHint(nearby.miles, placeName(nearby));
  if (query) return COPY.noMatchesHint;
  if (category) return COPY.emptyCategoryHint;
  return COPY.noMatchesHint;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
  const raw = params.q;
  const query = typeof raw === "string" ? raw : Array.isArray(raw) ? raw[0] : "";
  const rawCategory = params.category;
  const category =
    typeof rawCategory === "string" ? rawCategory : Array.isArray(rawCategory) ? rawCategory[0] : "";

  const nearby = parseNearby({ near: one(params.near), lat: one(params.lat), lng: one(params.lng), within: one(params.within) });
  const page = parsePage(one(params.page));

  const [{ pagination, cards, relatedCards, fallback, correctedQuery }, categories] = await Promise.all([
    getSearchView(query, category, nearby, page),
    getCategories(),
  ]);

  // Every page link carries the filters, and jumps to the results heading.
  const pageHref = (n: number) => `${searchHref({ q: query, category, nearby, page: n })}#${RESULTS_ID}`;
  // Past the last page (an old link, fewer results since): go to the last page there is.
  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    redirect(searchHref({ q: query, category, nearby, page: pagination.totalPages }));
  }

  const total = pagination.total;
  const categoryName = categories.find((c) => c.slug === category)?.name ?? null;
  // Which tile is the page being shown: the category, or "All" when nothing narrows the list.
  const currentTile = category || (!query ? "" : null);
  const CATEGORIES = buildCategoryTiles(categories, currentTile, nearby);

  return (
    <>
      <Header />

      <div className="bg-[#faf6e9]">
      <div className="max-w-[1280px] mx-auto w-full px-5 md:px-10">

      {/* ── Search Bar ── */}
      <div className="pt-5 md:pt-8">
        <SearchBar
          defaultValue={query}
          nearby={nearby}
          className="w-full md:max-w-[640px]"
          {...(category && !query ? { placeholder: COPY.categorySearchPlaceholder, shortPlaceholder: COPY.categorySearchPlaceholder } : {})}
        />
        <div className="mt-2">
          <NearbyControls nearby={nearby} query={query} category={category} />
        </div>
      </div>

      {/* ── Browse By Category ── */}
      <CategoryNav tiles={CATEGORIES} />

      {/* ── Results Heading ── */}
      <div id={RESULTS_ID} className="flex flex-col gap-2 pt-6 pb-2 md:pt-8 md:pb-3 scroll-mt-[80px] md:scroll-mt-4">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="font-display font-bold text-[20px] md:text-[24px] text-[#423926] uppercase break-words min-w-0">
            {resultsHeading(query, total, categoryName, nearby)}
          </h1>
          {total > 0 && (
            <div className="bg-[#c9d2cf] rounded-full px-[10px] py-[5px] flex-shrink-0">
              <span className="font-mono font-bold text-[11px] md:text-[13px] text-[#423926] uppercase whitespace-nowrap">
                {resultCountLabel(total)}
              </span>
            </div>
          )}
        </div>
        {total === 0 && (
          <p className="font-body text-[14px] md:text-[16px] text-[#596155]">{emptyHint(query, category, nearby)}</p>
        )}
        {nearby && (
          <p className="font-body text-[14px] md:text-[16px] text-[#596155]">
            {total > 0 ? (
              COPY.nearbyNote(nearby.miles, placeName(nearby))
            ) : (
              <Link href={searchHref({ q: query, category })} className="underline hover:text-[#2c4a34]">
                {COPY.searchEverywhere}
              </Link>
            )}
          </p>
        )}
      </div>

      {correctedQuery && (
        <p className="font-mono text-[12px] md:text-[13px] text-tan-ink pb-3 md:pb-4">
          {COPY.correctedQueryPrefix} <strong className="font-bold text-[#423926]">{correctedQuery}</strong>
        </p>
      )}

      {/* ── Business Grid + List ── */}
      <section className="pb-8 md:pb-12">
        <ResultsBlock cards={cards} firstIsMain />

        {relatedCards.length > 0 && (
          <>
            <div className="flex items-center gap-3 pt-4 pb-4 md:pt-6">
              <span className="font-mono font-bold text-[12px] md:text-[13px] text-tan-ink uppercase whitespace-nowrap">
                {COPY.relatedResultsLabel}
              </span>
              <div className="h-px bg-[#dbe0d9] flex-1" />
            </div>
            <ResultsBlock cards={relatedCards} />
          </>
        )}

        <PageLinks pagination={pagination} hrefFor={pageHref} label={COPY.resultsPagesLabel} />

        {fallback && (
          <div className="flex flex-col gap-4 md:gap-6 pt-2">
            {fallback.didYouMean && (
              <p className="font-mono text-[14px] md:text-[16px] text-[#423926]">
                {COPY.didYouMeanPrefix}{" "}
                <Link
                  // Re-runs the search with the suggested term, keeping any category/location filter.
                  href={searchHref({ q: fallback.didYouMean, category, nearby })}
                  className="font-bold underline hover:text-[#2c4a34] transition-colors"
                >
                  {fallback.didYouMean}
                </Link>
                ?
              </p>
            )}
            {fallback.cards.length > 0 && (
              <>
                <h2 className="font-display font-bold text-[18px] md:text-[22px] text-[#423926] uppercase">
                  {COPY.suggestionsHeading}
                </h2>
                {/* With no results above, the first suggestion is the page's main image. */}
                <ResultsBlock cards={fallback.cards} firstIsMain={cards.length === 0} />
              </>
            )}
          </div>
        )}
      </section>

      </div>{/* max-w container */}
      </div>{/* bg wrapper */}

      <Footer />
    </>
  );
}

// First three results as large cards, the rest as a compact list. Shared by the main
// results, the "Related results" group and the no-match fallback. One set of markup for
// every screen size (it used to be two, which also meant two copies of every photo).
// `firstIsMain`: the first card's photo is the likely largest paint, so it loads first.
function ResultsBlock({ cards, firstIsMain = false }: { cards: ResultCard[]; firstIsMain?: boolean }) {
  const grid = cards.slice(0, 3);
  const list = cards.slice(3);

  return (
    <>
      {/* ── Grid cards: stacked on phones, three across from md ── */}
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 mb-4 md:mb-6">
        {grid.map((card, i) => (
          <Link
            key={card.name}
            href={card.href}
            // Capped at a third of the row so 1–2 results don't stretch into giant square photos.
            className="md:flex-1 md:max-w-[calc((100%-48px)/3)] flex flex-col rounded-[12px] md:rounded-[16px] border border-[#dbe0d9] overflow-hidden bg-[#faf6e9] md:hover:shadow-md md:transition-shadow"
          >
            {/* Photo */}
            <div className="relative aspect-square w-full bg-[#c9d2cf] flex-shrink-0 overflow-hidden">
              {card.photo ? (
                <StoredPhoto
                  photo={card.photo}
                  alt={card.name}
                  // Page content is at most 1200px wide (1280 minus padding), 3 cards and 2 gaps.
                  sizes="(min-width: 1280px) 384px, (min-width: 768px) calc((100vw - 128px) / 3), calc(100vw - 40px)"
                  important={firstIsMain && i === 0}
                />
              ) : (
                <ListingPhotoPlaceholder listing={{ has_photos_in_review: card.photosInReview }} />
              )}
              {card.isNew && (
                <div className="absolute top-3 left-3 md:top-[14px] md:left-[14px] bg-[#2c4a34] px-2 py-1 md:px-[10px] md:py-[5px] rounded-[4px]">
                  <span className="font-mono font-semibold text-[10px] md:text-[11px] text-white uppercase">
                    NEWLY ADDED
                  </span>
                </div>
              )}
            </div>

            {/* Card Body */}
            <div className="flex flex-col gap-2 md:gap-[10px] p-4 md:p-6">
              <div className="bg-[#c9d2cf] self-start px-3 py-1 md:py-[5px] rounded-full">
                <span className="font-mono font-semibold text-[11px] md:text-[12px] text-[#423926] uppercase">
                  {card.category}
                </span>
              </div>
              <p className="font-display font-bold text-[16px] md:text-[20px] text-[#423926] uppercase underline leading-tight">
                {card.name}
              </p>
              {card.addressLabel && (
                <p className="font-mono font-semibold text-[12px] md:text-[13px] text-[#423926] -mb-[4px] md:-mb-[6px]">{card.addressLabel}</p>
              )}
              {(card.location || card.distanceMiles != null) && (
                <p className="font-mono text-[12px] md:text-[13px] text-tan-ink">
                  {whereLine(card)}
                </p>
              )}
              <p className="font-mono text-[13px] md:text-[14px] text-[#423926] leading-snug line-clamp-2">
                {firstSentence(card.description)}
              </p>
            </div>
          </Link>
        ))}
      </div>

      {/* ── List Items (desktop + mobile) ── */}
      <div className="flex flex-col">
        {list.map((item, i) => (
          <div key={item.name}>
            <Link
              href={item.href}
              className="flex gap-4 items-center py-3 md:py-[12px] group"
            >
              {/* Thumbnail */}
              <div className="relative w-[52px] h-[52px] md:w-[72px] md:h-[72px] flex-shrink-0 rounded-[8px] md:rounded-[12px] border border-[#dbe0d9] overflow-hidden bg-[#c9d2cf]">
                {item.photo ? (
                <StoredPhoto photo={item.photo} alt={item.name} sizes="(min-width: 768px) 72px, 52px" />
              ) : (
                <ListingPhotoPlaceholder listing={{ has_photos_in_review: item.photosInReview }} size="thumb" />
              )}
              </div>

              {/* Content */}
              <div className="flex flex-1 flex-col gap-[5px] min-w-0">
                {/* Name + Location */}
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-bold text-[15px] md:text-[18px] text-[#423926] uppercase underline leading-none truncate group-hover:text-[#2c4a34] transition-colors">
                    {item.name}
                  </p>
                  {(item.location || item.distanceMiles != null) && (
                    <p className="font-mono text-[12px] md:text-[13px] text-tan-ink whitespace-nowrap flex-shrink-0">
                      {whereLine(item)}
                    </p>
                  )}
                </div>
                {item.addressLabel && (
                  <p className="font-mono font-semibold text-[12px] md:text-[13px] text-[#423926] truncate">
                    {item.addressLabel}
                  </p>
                )}

                {/* Category tag */}
                <div className="bg-[#c9d2cf] self-start px-3 py-[4px] rounded-full">
                  <span className="font-mono font-bold text-[11px] md:text-[13px] text-[#423926] uppercase whitespace-nowrap">
                    {item.category}
                  </span>
                </div>

                {/* Description — hidden on mobile to keep list compact */}
                <p className="hidden md:block font-display font-bold text-[14px] text-[#423926] leading-snug line-clamp-2">
                  {firstSentence(item.description)}
                </p>
              </div>
            </Link>

            {/* Divider (skip after last) */}
            {i < list.length - 1 && (
              <div className="h-px bg-[#dbe0d9] w-full" />
            )}
          </div>
        ))}
      </div>
    </>
  );
}
