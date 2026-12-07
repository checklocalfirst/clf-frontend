import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BusinessGallery from "@/components/BusinessGallery";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import SearchBar from "@/components/SearchBar";
import { getPublicDiscounts } from "@/lib/business-dashboard";
import { getBusinessPhotos, toCardPhoto, type Photo } from "@/lib/directory";
import { chooseHero } from "@/lib/listing/hero";
import { getPublicListing, publicDetails, type PublicDetails, type PublicListing } from "@/lib/listing/public";
import { DEFAULT_OG_IMAGE, getSiteUrl } from "@/lib/site";
import { openingHoursSpecification, schemaTelephone } from "@/lib/listing/structuredData";
import AboutSection from "./_components/AboutSection";
import DiscountBanner from "./_components/DiscountBanner";
import HeroPhoto from "./_components/HeroPhoto";
import OwnerPhotoPrompt from "@/components/listing/OwnerPhotoPrompt";
import ListingIntro from "./_components/ListingIntro";
import OwnerSection from "./_components/OwnerSection";
import TimelineSection, { type TimelineEntry } from "./_components/TimelineSection";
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
  if (listing.has_approved_photos === false) return [];
  const photos = listing.photos ?? (await getBusinessPhotos(listing.slug).catch(() => [] as Photo[]));
  return photos.filter((p) => p.approved).sort((a, b) => a.display_order - b.display_order);
}

function mapsUrlFor(details: PublicDetails): string | null {
  return details.streetAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(details.streetAddress)}`
    : null;
}

function timelineEntries(listing: PublicListing, photos: Photo[]): TimelineEntry[] {
  if (listing.business_tier !== "premium") return [];
  const slots = [
    [1, listing.timeline_year_1, listing.timeline_description_1],
    [2, listing.timeline_year_2, listing.timeline_description_2],
    [3, listing.timeline_year_3, listing.timeline_description_3],
  ] as const;
  return slots.flatMap(([slot, year, description]) =>
    // String(): newer APIs send the year as a number.
    year && description
      ? [{ year: String(year), description, photoUrl: photos.find((p) => p.photo_type === "timeline" && p.timeline_slot === slot)?.photo_url }]
      : []
  );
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
  // Missing or failing: the page itself shows the 404 or the error.
  if (!listing) return {};

  const { hero } = chooseHero(await approvedPhotos(listing));
  const where = publicDetails(listing).placeLine;
  const description =
    listing.description?.trim() ||
    `${listing.name}${where ? ` in ${where}` : ""}: find hours, contact info, and more on Check Local First.`;

  return {
    title: listing.name,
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
  // Both at once: the discounts don't depend on the listing.
  const [listing, discounts] = await Promise.all([getPublicListing(slug), getPublicDiscounts(slug).catch(() => [])]);
  if (!listing) notFound();

  const photos = await approvedPhotos(listing);
  const activeDiscount = discounts[0] ?? null;

  const details = publicDetails(listing);
  const mapsUrl = mapsUrlFor(details);
  // The main photo leads the page (or the first gallery photo); the gallery doesn't repeat it.
  const { hero, gallery } = chooseHero(photos);
  const ownerPhoto = photos.find((p) => p.photo_type === "owner");
  const timeline = timelineEntries(listing, photos);
  const ownerBio = listing.about_owner?.trim();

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

      {activeDiscount && <DiscountBanner slug={listing.slug} discount={activeDiscount} />}

      <ListingIntro listing={listing} details={details} mapsUrl={mapsUrl} />

      <HeroPhoto
        name={listing.name}
        photo={hero && toCardPhoto(hero)}
        pilot={!!listing.pilot_business}
        listing={listing}
      />
      <OwnerPhotoPrompt slug={listing.slug} hasApprovedPhotos={photos.length > 0} inReview={listing.has_photos_in_review === true} />

      <BusinessGallery photos={gallery.map((p) => ({ id: p.id, ...toCardPhoto(p) }))} businessName={listing.name} />

      <AboutSection description={listing.description} />

      {ownerBio && ownerPhoto && (
        <OwnerSection bio={ownerBio} photoUrl={ownerPhoto.photo_url} firstName={listing.users?.first_name ?? listing.name} />
      )}

      {timeline.length > 0 && <TimelineSection entries={timeline} visitHref={mapsUrl ?? listing.website_url} />}

      <Footer />
    </main>
  );
}
