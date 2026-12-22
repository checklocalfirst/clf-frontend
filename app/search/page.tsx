import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchBar from "@/components/SearchBar";
import CategoryNav from "@/components/search/CategoryNav";
import NearbyControls from "@/components/search/NearbyControls";
import PageLinks from "@/components/search/PageLinks";
import ResultsBlock, { businessCard, UNCATEGORIZED_LABEL, type ResultCard } from "@/components/search/ResultsBlock";
import type { Pagination } from "@/lib/api";
import { parseNearby, type Nearby } from "@/lib/search/nearby";
import { paginate, parsePage, resultCountLabel, searchHref } from "@/lib/search/paging";
import { categoryTiles } from "@/lib/search/categoryPages";
import { placeLine } from "@/lib/listing/address";
import {
  getCategories,
  getEnrichedBusinesses,
  isNewBusiness,
  searchBusinesses,
  withCardExtras,
  type SearchResult,
} from "@/lib/directory";

export const metadata: Metadata = {
  title: "Browse Local Businesses",
  description:
    "Search and browse independently owned businesses in Reno, NV by category — clothing, home decor, gifts, art, jewelry, plants, sustainable goods, beauty, and more.",
  alternates: { canonical: "/search" },
};

const COPY = {
  nearYouHeading: "Businesses Near You",
  nearAreaHeading: (area: string) => `Businesses Near ${area}`,
  nearbyNote: (miles: number, place: string) =>
    `Within ${miles} miles of ${place}. Online-only businesses aren\u2019t listed here, and farmers\u2019 market sellers show up while the market is open.`,
  yourLocation: "you",
  searchEverywhere: "Search everywhere instead",
  allBusinessesHeading: "All Businesses",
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
      category: business.categories[0]?.name ?? UNCATEGORIZED_LABEL,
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
  const cards = businesses.map(businessCard);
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
  const CATEGORIES = categoryTiles(categories, currentTile, nearby);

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
