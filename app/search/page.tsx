import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchBar from "@/components/SearchBar";
import { Section, SectionHeading } from "@/components/membership/sections";
import CategoryNav from "@/components/search/CategoryNav";
import NearbyControls from "@/components/search/NearbyControls";
import { BusinessInvite, SearchHero } from "@/components/search/SearchSections";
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
  heading: "Somebody Around Here Has It",
  intro: "Type in what you need and meet the neighbor who sells it, makes it or fixes it.",
  nearYouHeading: "Businesses Near You",
  nearAreaHeading: (area: string) => `Businesses Near ${area}`,
  nearbyNote: (miles: number, place: string) =>
    `Within ${miles} miles of ${place}. Online-only businesses aren\u2019t listed here, and farmers\u2019 market sellers show up while the market is open.`,
  yourLocation: "you",
  searchEverywhere: "Search everywhere instead",
  allBusinessesHeading: "All Businesses",
  allCount: (n: number) => `${n} local ${n === 1 ? "business" : "businesses"}`,
  relatedResultsLabel: "Related Results",
  didYouMeanPrefix: "Did you mean",
  noMatchesHeading: (query: string) => `No Matches for \u201c${query}\u201d`,
  noMatchesHint: "Try different or fewer words, or browse a category below.",
  emptyCategoryHint: "No businesses in this category yet. Try another category below.",
  noneNearbyHint: (miles: number, place: string) => `Nothing within ${miles} miles of ${place} yet. Try a bigger distance.`,
  suggestionsHeading: "You Might Like",
  correctedQueryPrefix: "Showing results for",
  // Searching from a category page searches every category (the box doesn't keep the filter).
  categorySearchPlaceholder: "Search all categories...",
  resultsPagesLabel: "Search results pages",
};

/** How many businesses to suggest when a search finds nothing (the API sends up to 50). */
const MAX_SUGGESTIONS = 6;

/** The results' anchor: page links jump here, past the search box and categories. */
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
  return COPY.heading;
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

  // Nothing narrows the list: the page introduces itself. Otherwise it says what was found.
  const browsingAll = !query && !category && !nearby;
  const categoryNav = <CategoryNav tiles={CATEGORIES} />;

  return (
    <>
      <Header />
      <main>
        <SearchHero title={resultsHeading(query, total, categoryName, nearby)} intro={browsingAll ? COPY.intro : total === 0 ? emptyHint(query, category, nearby) : undefined}>
          <SearchBar
            defaultValue={query}
            nearby={nearby}
            className="w-full"
            {...(category && !query ? { placeholder: COPY.categorySearchPlaceholder, shortPlaceholder: COPY.categorySearchPlaceholder } : {})}
          />
          <NearbyControls nearby={nearby} query={query} category={category} />
          {nearby && (
            <p className="font-body text-[15px] md:text-[16px] leading-[1.5] text-balance text-brown">
              {total > 0 ? (
                COPY.nearbyNote(nearby.miles, placeName(nearby))
              ) : (
                <Link href={searchHref({ q: query, category })} className="underline hover:text-forest-dark">
                  {COPY.searchEverywhere}
                </Link>
              )}
            </p>
          )}
        </SearchHero>

        {/* After a typed search the results come first, and the categories follow them. */}
        {!query && categoryNav}

        {(total > 0 || fallback) && (
          <Section id={RESULTS_ID} tone={query ? "bg-cream-muted" : "bg-cream-warm"}>
            {browsingAll && <SectionHeading title={COPY.allBusinessesHeading}>{COPY.allCount(total)}</SectionHeading>}
            {!browsingAll && total > 0 && (
              <p className="mb-8 md:mb-10 text-center font-body text-[17px] md:text-[19px] leading-[1.6] text-brown">
                {resultCountLabel(total)}
                {correctedQuery && (
                  <>
                    {". "}
                    {COPY.correctedQueryPrefix} <strong className="font-bold">{correctedQuery}</strong>
                  </>
                )}
              </p>
            )}

            {cards.length > 0 && <ResultsBlock cards={cards} firstIsMain />}

            {relatedCards.length > 0 && (
              <div className="pt-14 md:pt-20">
                <SectionHeading title={COPY.relatedResultsLabel} />
                <ResultsBlock cards={relatedCards} />
              </div>
            )}

            <PageLinks pagination={pagination} hrefFor={pageHref} label={COPY.resultsPagesLabel} />

            {fallback?.didYouMean && (
              <p className="not-last:mb-10 text-center font-body text-[17px] md:text-[19px] text-brown">
                {COPY.didYouMeanPrefix}{" "}
                <Link
                  // Re-runs the search with the suggested term, keeping any category/location filter.
                  href={searchHref({ q: fallback.didYouMean, category, nearby })}
                  className="font-bold underline hover:text-forest-dark transition-colors"
                >
                  {fallback.didYouMean}
                </Link>
                ?
              </p>
            )}
            {fallback && fallback.cards.length > 0 && (
              <>
                <SectionHeading title={COPY.suggestionsHeading} />
                {/* With no results above, the first suggestion is the page's main image. */}
                <ResultsBlock cards={fallback.cards} firstIsMain={cards.length === 0} />
              </>
            )}
          </Section>
        )}

        {query && categoryNav}

        <BusinessInvite />
      </main>
      <Footer />
    </>
  );
}
