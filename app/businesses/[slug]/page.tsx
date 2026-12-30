import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import SearchBar from "@/components/SearchBar";
import { getPublicDiscounts } from "@/lib/business-dashboard";
import { getBusinessPhotos, getBusinessServices, type Photo } from "@/lib/directory";
import { chooseHero } from "@/lib/listing/hero";
import { getPublicListing, publicDetails, type PublicDetails, type PublicListing } from "@/lib/listing/public";
import { DEFAULT_OG_IMAGE, getSiteUrl } from "@/lib/site";
import { offeringNames } from "@/lib/listing/offerings";
import { searchDescription, searchTitle } from "@/lib/listing/searchPreview";
import { openingHoursSpecification, schemaTelephone } from "@/lib/listing/structuredData";
import OwnerPhotoPrompt from "@/components/listing/OwnerPhotoPrompt";
import ListingSections from "./_components/ListingSections";
import TrackPageView from "./_components/TrackPageView";

type Props = { params: Promise<{ slug: string }> };

// Incremental Static Regeneration (docs/ARCHITECTURE.md, "Performance"): each listing is
// built on its first visit, then served from the cache and rebuilt in the background at
// most once a minute. Visitors no longer wait for the API on every view. Keep in step
// with PUBLIC_REVALIDATE_SECONDS (this value must be a literal for Next to read it).
export const revalidate = 60;

// None are built ahead (so `next build` never needs the API); every slug is built on demand.
export async function generateStaticParams(): Promise<Array<{ slug: string }>> {
  return [];
}

/**
 * Approved photos in display order. The listing response includes them; an older API
 * doesn't, so then they're fetched, unless the API says there are none.
 */
async function approvedPhotos(listing: PublicListing): Promise<Photo[]> {
  // has_approved_photos leaves out the logo (API 074), so photos the API sent always count.
  if (!listing.photos && listing.has_approved_photos === false) return [];
  const photos = listing.photos ?? (await getBusinessPhotos(listing.slug).catch(() => [] as Photo[]));
  return photos.filter((p) => p.approved).sort((a, b) => a.display_order - b.display_order);
}

/** schema.org data for search engines, with only what the owner shows on the page. */
function jsonLd(listing: PublicListing, details: PublicDetails, imageUrl: string | undefined) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: listing.name,
    description: listing.description ?? undefined,
    url: `${getSiteUrl()}/businesses/${listing.slug}`,
    telephone: details.phone ? schemaTelephone(details.phone) : undefined,
    email: details.email ?? undefined,
    image: imageUrl,
    address: details.onlineOnly
      ? undefined
      : {
          "@type": "PostalAddress",
          streetAddress: details.streetAddress ? (listing.address ?? undefined) : undefined,
          addressLocality: listing.city ?? undefined,
          addressRegion: listing.state ?? undefined,
          postalCode: details.streetAddress ? (listing.zip ?? undefined) : undefined,
          addressCountry: "US",
        },
    // Only when the page shows the hours: details.hours is null when the owner hides them.
    openingHoursSpecification: openingHoursSpecification(details.hours),
    ...(listing.website_url ? { sameAs: [listing.website_url] } : {}),
  };
}

// Next dedupes the identical fetches here and in the page, so this costs no extra request.
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const listing = await getPublicListing(slug).catch(() => null);
  // Missing or failing: the page itself shows the 404 or the error. (A 404's title comes
  // from ./layout.tsx: Next doesn't use a page's metadata once it calls notFound().)
  if (!listing) return {};

  const { hero } = chooseHero(await approvedPhotos(listing));
  const where = publicDetails(listing).placeLine;
  const description =
    searchDescription(listing.description ?? "") ||
    `${listing.name}${where ? ` in ${where}` : ""}: find hours, contact info, and more on Check Local First.`;

  return {
    title: searchTitle(listing),
    description,
    alternates: { canonical: `/businesses/${listing.slug}` },
    openGraph: {
      title: listing.name,
      description,
      type: "website",
      // Without a photo, the site's default preview: leaving images out would drop it.
      images: hero ? [{ url: hero.photo_url }] : [DEFAULT_OG_IMAGE],
    },
    twitter: { card: "summary_large_image", title: listing.name, description },
  };
}

/**
 * /businesses/<slug>: an approved listing. Shows only what the owner chose to show
 * (phone, email, hours, street address), no address or map for online-only businesses,
 * and a placeholder in place of the hero until a photo is approved. An unknown slug is a real 404.
 */
export default async function BusinessDetailPage({ params }: Props) {
  const { slug } = await params;
  // All at once: the discounts and offerings don't depend on the listing.
  const [listing, discounts, services] = await Promise.all([
    getPublicListing(slug),
    getPublicDiscounts(slug).catch(() => []),
    getBusinessServices(slug).catch(() => []),
  ]);
  if (!listing) notFound();

  const photos = await approvedPhotos(listing);
  // For search engines; the page itself is ListingSections.
  const details = publicDetails(listing);
  const { hero } = chooseHero(photos);

  return (
    <main className="bg-[#faf6e9]">
      {/* `<` is escaped so a business name or description can't end the script tag early. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd(listing, details, hero?.photo_url)).replace(/</g, "\\u003c"),
        }}
      />
      <TrackPageView slug={listing.slug} />
      <Header />

      <div className="bg-[#faf6e9] border-b border-[#dbe0d9]">
        <div className="hidden md:flex items-center justify-center h-[112px] px-[280px]">
          <SearchBar className="w-[880px]" />
        </div>
        <div className="md:hidden flex items-center h-[72px] px-[16px]">
          <SearchBar className="w-full" />
        </div>
      </div>

      <ListingSections
        listing={listing}
        photos={photos}
        offerings={offeringNames(services)}
        discount={discounts[0] ?? null}
        afterHero={
          <OwnerPhotoPrompt slug={listing.slug} hasApprovedPhotos={photos.length > 0} inReview={listing.has_photos_in_review === true} />
        }
      />

      <Footer />
    </main>
  );
}
