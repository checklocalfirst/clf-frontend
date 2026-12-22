import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import SearchBar from "@/components/SearchBar";
import CategoryNav from "@/components/search/CategoryNav";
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
  empty: "No businesses in this category yet. Try another category above.",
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

      <div className="bg-[#faf6e9]">
        <div className="max-w-[1280px] mx-auto w-full px-5 md:px-10">
          <div className="pt-5 md:pt-8">
            <SearchBar className="w-full md:max-w-[640px]" placeholder={COPY.searchPlaceholder} shortPlaceholder={COPY.searchPlaceholder} />
            <div className="mt-2">
              <NearbyControls query="" category={slug} />
            </div>
          </div>

          <CategoryNav tiles={categoryTiles(categories, slug)} />

          <div className="flex flex-col gap-3 pt-6 pb-5 md:pt-8 md:pb-6">
            <div className="flex items-center gap-3 min-w-0">
              <h1 className="font-display font-bold text-[20px] md:text-[24px] text-[#423926] uppercase break-words min-w-0">{heading}</h1>
              {businesses.length > 0 && (
                <span className="bg-[#c9d2cf] rounded-full px-[10px] py-[5px] flex-shrink-0 font-mono font-bold text-[11px] md:text-[13px] text-[#423926] uppercase whitespace-nowrap">
                  {COPY.count(businesses.length)}
                </span>
              )}
            </div>
            <p className="font-body text-[14px] md:text-[16px] text-[#596155] leading-[1.6] max-w-[760px]">
              {businesses.length > 0 ? intro : COPY.empty}
            </p>
          </div>

          <section className="pb-8 md:pb-12">
            <ResultsBlock cards={businesses.map(businessCard)} firstIsMain />
          </section>
        </div>
      </div>

      <Footer />
    </>
  );
}
