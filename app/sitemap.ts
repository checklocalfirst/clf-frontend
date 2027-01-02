import type { MetadataRoute } from "next";
import { getCategories, getEnrichedBusinesses } from "@/lib/directory";
import { inCategory, MIN_LISTED_BUSINESSES } from "@/lib/search/categoryPages";
import { categoryHref } from "@/lib/search/paging";
import { getSiteUrl } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/search`, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/membership/businesses`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/who-belongs`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/membership/locals`, changeFrequency: "monthly", priority: 0.6 },
  ];

  // GET /businesses only ever returns approved businesses (lib/directory.ts), so
  // nothing pending/suspended/rejected — and therefore un-viewable — ends up here.
  const [businesses, categories] = await Promise.all([
    getEnrichedBusinesses().catch(() => []),
    getCategories().catch(() => []),
  ]);
  const businessRoutes: MetadataRoute.Sitemap = businesses.map((business) => ({
    url: `${siteUrl}/businesses/${business.slug}`,
    lastModified: business.updated_at,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  // Only the categories search engines are asked to list (app/categories/[slug]).
  const categoryRoutes: MetadataRoute.Sitemap = categories
    .filter((c) => inCategory(businesses, c.slug).length >= MIN_LISTED_BUSINESSES)
    .map((c) => ({ url: `${siteUrl}${categoryHref(c.slug)}`, changeFrequency: "weekly", priority: 0.7 }));

  return [...staticRoutes, ...categoryRoutes, ...businessRoutes];
}
