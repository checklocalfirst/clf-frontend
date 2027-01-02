import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { SECONDARY_BUTTON, Section, SectionHeading } from "@/components/membership/sections";
import CategoryNav from "@/components/search/CategoryNav";
import NearbyControls from "@/components/search/NearbyControls";
import { MemberInvite, ResultsIntro, SearchHero } from "@/components/search/SearchSections";
import PageLinks from "@/components/search/PageLinks";
import SearchNoter from "@/components/search/SearchNoter";
import ResultsBlock, { businessCard, UNCATEGORIZED_LABEL, type ResultCard } from "@/components/search/ResultsBlock";
import type { Pagination } from "@/lib/api";
import { parseNearby, type Nearby } from "@/lib/search/nearby";
import { paginate, parsePage, resultCountLabel, searchHref } from "@/lib/search/paging";
import { categoryTiles } from "@/lib/search/categoryPages";
import { cardPlace } from "@/lib/listing/address";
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
  heading: "What Are You Looking For?",
  newestHeading: "New to the Neighborhood",
  seeAll: (n: number) => `See all ${n} businesses`,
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
  resultsPagesLabel: "Search results pages",
};

/** How many businesses to suggest when a search finds nothing (the API sends up to 50). */
const MAX_SUGGESTIONS = 6;

/** How many of the newest businesses the start page shows, however many have joined. */
const NEWEST = 6;

/** The results' anchor: page links jump here, past the search box and categories. */
const RESULTS_ID = "results";

interface SearchView {
  /** The API's paging for this view (the "All Businesses" list is paged here instead). */
  pagination: Pagination;
  cards: ResultCard[];
  // match_quality "partial" results, shown under a "Related results" divider
  relatedCards: ResultCard[];
  /** The businesses on this page of a typed search, in order, for counting what it led to. */
  shown: { id: number; slug: string }[];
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
      location: cardPlace(business),
      description: business.description ?? bestMatch.name,
      photo: business.primary_photo,
      isNew: isNewBusiness(business.created_at),
      href: `/businesses/${business.slug}`,
      distanceMiles: distance_miles,
      photosInReview: business.has_photos_in_review === true,
    };
  });
}

/** What plain /search shows under the categories: the newest few, and how many there are in all. */
async function getNewest(): Promise<{ cards: ResultCard[]; total: number }> {
  const businesses = await getEnrichedBusinesses();
  const newest = new Set([...businesses].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, NEWEST));
  // Shown in the list's own order, which puts Premium first.
  return { cards: businesses.filter((b) => newest.has(b)).map(businessCard), total: businesses.length };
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
      shown: results.map(({ business }) => ({ id: business.id, slug: business.slug })),
      fallback: fallback && { didYouMean: fallback.did_you_mean, cards: fallbackCards },
      correctedQuery: corrected_query?.trim() || undefined,
    };
  }

  // GET /businesses returns every listing at once: show it a page at a time, like search.
  const { data: businesses, pagination } = paginate(await getEnrichedBusinesses(), page);
  const cards = businesses.map(businessCard);
  return { pagination, cards, relatedCards: [], shown: [] };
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

  // Plain /search is a place to start: the box, the categories and a few new faces, so it
  // stays this size with hundreds of businesses. The full list is /search?all=1 (and older
  // links to /search?page=2).
  if (!query && !category && !nearby && page === 1 && one(params.all) !== "1") return renderStart();

  const [{ pagination, cards, relatedCards, shown, fallback, correctedQuery }, categories] = await Promise.all([
    getSearchView(query, category, nearby, page),
    getCategories(),
  ]);

  // Every page link carries the filters, and jumps to the results.
  const hrefForPage = (n: number) => searchHref({ q: query, category, nearby, page: n, all: true });
  // Past the last page (an old link, fewer results since): go to the last page there is.
  if (pagination.totalPages > 0 && page > pagination.totalPages) {
    redirect(hrefForPage(pagination.totalPages));
  }

  const total = pagination.total;
  const categoryName = categories.find((c) => c.slug === category)?.name ?? null;
  // Which tile is the page being shown: the category, or "All" when nothing narrows the list.
  const currentTile = category || (!query ? "" : null);
  const categoryNav = <CategoryNav tiles={categoryTiles(categories, currentTile, nearby)} />;

  const resultsIntro = (
    <ResultsIntro count={total > 0 ? resultCountLabel(total) : undefined} controls={<NearbyControls nearby={nearby} query={query} category={category} />}>
      {total > 0 && correctedQuery && (
        <p>
          {COPY.correctedQueryPrefix} <strong className="font-bold">{correctedQuery}</strong>
        </p>
      )}
      {nearby && (
        <p className="max-w-[720px] text-[17px] md:text-[18px] text-balance">
          {total > 0 ? (
            COPY.nearbyNote(nearby.miles, placeName(nearby))
          ) : (
            <Link href={searchHref({ q: query, category, all: true })} className="underline hover:text-forest-dark">
              {COPY.searchEverywhere}
            </Link>
          )}
        </p>
      )}
      {fallback?.didYouMean && (
        <p>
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
    </ResultsIntro>
  );

  return (
    <>
      <Header />
      <main>
        <SearchHero
          title={resultsHeading(query, total, categoryName, nearby)}
          intro={total === 0 ? emptyHint(query, category, nearby) : undefined}
          query={query}
          nearby={nearby}
        >
          {query && resultsIntro}
        </SearchHero>
        {query && <SearchNoter query={query} category={category} hadLocation={!!nearby} total={total} shown={shown} />}

        {/* After a typed search the results come first, right under the box on the same background,
            and the categories follow them. */}
        {!query && categoryNav}

        <Section id={RESULTS_ID} tone={query ? "bg-cream-warm pt-0!" : undefined}>
          {!query && <div className="mb-9 md:mb-12">{resultsIntro}</div>}

          {cards.length > 0 && <ResultsBlock cards={cards} firstIsMain />}

          {relatedCards.length > 0 && (
            <div className="pt-14 md:pt-20">
              <SectionHeading title={COPY.relatedResultsLabel} />
              <ResultsBlock cards={relatedCards} />
            </div>
          )}

          <PageLinks pagination={pagination} hrefFor={(n) => `${hrefForPage(n)}#${RESULTS_ID}`} label={COPY.resultsPagesLabel} />

          {fallback && fallback.cards.length > 0 && (
            <>
              <SectionHeading title={COPY.suggestionsHeading} />
              {/* With no results above, the first suggestion is the page's main image. */}
              <ResultsBlock cards={fallback.cards} firstIsMain={cards.length === 0} />
            </>
          )}
        </Section>

        {query && categoryNav}

        <MemberInvite />
      </main>
      <Footer />
    </>
  );
}

async function renderStart() {
  const [{ cards, total }, categories] = await Promise.all([getNewest(), getCategories()]);

  return (
    <>
      <Header />
      <main>
        <SearchHero title={COPY.heading} />
        <CategoryNav tiles={categoryTiles(categories, null)} />
        {cards.length > 0 && (
          <Section>
            <SectionHeading title={COPY.newestHeading} />
            <ResultsBlock oneRow cards={cards} firstIsMain />
            {total > cards.length && (
              <p className="pt-12 md:pt-16 text-center">
                <Link href={searchHref({ all: true })} className={SECONDARY_BUTTON}>
                  {COPY.seeAll(total)}
                </Link>
              </p>
            )}
          </Section>
        )}
        <MemberInvite />
      </main>
      <Footer />
    </>
  );
}
