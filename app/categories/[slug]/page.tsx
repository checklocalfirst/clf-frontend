import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { Section } from "@/components/membership/sections";
import CategoryNav from "@/components/search/CategoryNav";
import { MemberInvite, ResultsIntro, SearchHero, SearchMain } from "@/components/search/SearchSections";
import ShowMore from "@/components/search/ShowMore";
import NearbyControls from "@/components/search/NearbyControls";
import ResultsBlock, { businessCard } from "@/components/search/ResultsBlock";
import { getCategories, getEnrichedBusinesses } from "@/lib/directory";
import { categoryPageCopy, categoryTiles, inCategory, MIN_LISTED_BUSINESSES } from "@/lib/search/categoryPages";
import { categoryHref } from "@/lib/search/paging";
import { DEFAULT_OG_IMAGE } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };

const COPY = {
  showMore: "Show more",
  count: (n: number) => `${n} ${n === 1 ? "business" : "businesses"}`,
  empty: "No businesses in this category yet. Try another category below.",
};

/** Businesses shown at a time: full rows, two, three or four across. */
const BATCH = 24;

function batches<T>(items: T[]): T[][] {
  return Array.from({ length: Math.ceil(items.length / BATCH) }, (_, i) => items.slice(i * BATCH, (i + 1) * BATCH));
}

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
      <SearchMain>
        <SearchHero title={heading} intro={businesses.length > 0 ? intro : COPY.empty} />

        <CategoryNav tiles={categoryTiles(categories, slug)} />

        {businesses.length > 0 && (
          <Section>
            <div className="mb-9 md:mb-12">
              <ResultsIntro count={COPY.count(businesses.length)} controls={<NearbyControls query="" category={slug} />} />
            </div>
            <ShowMore label={COPY.showMore}>
              {batches(businesses).map((batch, i) => (
                <ResultsBlock key={batch[0].id} cards={batch.map(businessCard)} firstIsMain={i === 0} />
              ))}
            </ShowMore>
          </Section>
        )}

        <MemberInvite />
      </SearchMain>
      <Footer />
    </>
  );
}
