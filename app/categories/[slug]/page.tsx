import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import SearchBar from "@/components/SearchBar";
import { Section } from "@/components/membership/sections";
import CategoryNav from "@/components/search/CategoryNav";
import { BusinessInvite, SearchHero } from "@/components/search/SearchSections";
import NearbyControls from "@/components/search/NearbyControls";
import ResultsBlock, { businessCard } from "@/components/search/ResultsBlock";
import { getCategories, getEnrichedBusinesses } from "@/lib/directory";
import { categoryPageCopy, categoryTiles, inCategory, MIN_LISTED_BUSINESSES } from "@/lib/search/categoryPages";
import { categoryHref } from "@/lib/search/paging";
import { DEFAULT_OG_IMAGE } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

const COPY = {
  searchPlaceholder: "Search all categories...",
  count: (n: number) => `${n} ${n === 1 ? "business" : "businesses"}`,
  empty: "No businesses in this category yet. Try another category below.",
};

// Cached like the listing pages: built on the first visit, then rebuilt at most once a
// minute. Keep in step with PUBLIC_REVALIDATE_SECONDS (Next needs a literal here).
export const revalidate = 60;

// None are built ahead, so `next build` never needs the API.
export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  return [];
}

// Next dedupes these fetches between the metadata and the page.
async function loadCategory(slug: string) {
  const [categories, businesses] = await Promise.all([getCategories(), getEnrichedBusinesses()]);
  const category = categories.find((c) => c.slug === slug);
  return category ? { category, categories, businesses: inCategory(businesses, slug) } : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await loadCategory(slug).catch(() => null);
  if (!found) return { title: "Category not found" };

  const { heading, intro } = categoryPageCopy(found.category);
  return {
    title: heading,
    description: intro,
    alternates: { canonical: categoryHref(slug) },
    openGraph: { title: heading, description: intro, type: "website", images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: heading, description: intro },
    ...(found.businesses.length < MIN_LISTED_BUSINESSES && { robots: { index: false, follow: true } }),
  };
}

/**
 * /categories/<slug>: every live business in one category, at an address of its own that
 * search engines can list. Choosing a location goes to /search, which measures distances.
 */
export default async function CategoryPage({ params }: Props) {
  const { slug } = await params;
  const found = await loadCategory(slug);
  if (!found) notFound();

  const { category, categories, businesses } = found;
  const { heading, intro } = categoryPageCopy(category);

  return (
    <>
      <Header />
      <main>
        <SearchHero title={heading} intro={businesses.length > 0 ? intro : COPY.empty}>
          <SearchBar className="w-full" placeholder={COPY.searchPlaceholder} shortPlaceholder={COPY.searchPlaceholder} />
          <NearbyControls query="" category={slug} />
        </SearchHero>

        <CategoryNav tiles={categoryTiles(categories, slug)} />

        {businesses.length > 0 && (
          <Section>
            <p className="mb-8 md:mb-10 text-center font-body text-[17px] md:text-[19px] leading-[1.6] text-brown">
              {COPY.count(businesses.length)}
            </p>
            <ResultsBlock cards={businesses.map(businessCard)} firstIsMain />
          </Section>
        )}

        <BusinessInvite />
      </main>
      <Footer />
    </>
  );
}
