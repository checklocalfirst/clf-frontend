import type { ReactNode } from "react";
import BusinessGallery from "@/components/BusinessGallery";
import { toCardPhoto, type Photo } from "@/lib/directory";
import { focusStyle } from "@/lib/photos/focus";
import { mapsSearchUrl } from "@/lib/listing/address";
import { chooseHero, heroShape } from "@/lib/listing/hero";
import { publicDetails, type PublicListing } from "@/lib/listing/public";
import AboutSection from "./AboutSection";
import DiscountBanner from "./DiscountBanner";
import HeroPhoto from "./HeroPhoto";
import ListingIntro, { IntroBeside } from "./ListingIntro";
import Offerings from "./Offerings";
import OwnerSection from "./OwnerSection";
import TimelineSection, { type TimelineEntry } from "./TimelineSection";
import { CarriedBrands, WhereToFindUs } from "./WhereToFindUs";

export interface ListingSectionsProps {
  listing: PublicListing;
  /** Approved photos in display order. */
  photos: Photo[];
  /** Names of what the business offers (lib/listing/offerings.ts). */
  offerings: readonly string[];
  /** The member offer shown across the top, if one is running. */
  discount: { id: number; description: string } | null;
  /** Shown under the hero: the public page's owner-only photo prompt, or the preview's. */
  afterHero?: ReactNode;
}

/** The Premium timeline's entries, each with its milestone's approved photo if there is one. */
export function timelineEntries(listing: PublicListing, photos: Photo[]): TimelineEntry[] {
  if (listing.business_tier !== "premium") return [];
  const slots = [
    [1, listing.timeline_year_1, listing.timeline_description_1],
    [2, listing.timeline_year_2, listing.timeline_description_2],
    [3, listing.timeline_year_3, listing.timeline_description_3],
  ] as const;
  return slots.flatMap(([slot, year, description]) =>
    // String(): newer APIs send the year as a number.
    year && description
      ? [milestone(String(year), description, photos.find((p) => p.photo_type === "timeline" && p.timeline_slot === slot))]
      : []
  );
}

function milestone(year: string, description: string, photo: Photo | undefined): TimelineEntry {
  const entry: TimelineEntry = { year, description, photoUrl: photo?.photo_url };
  const style = focusStyle(photo);
  return style ? { ...entry, photoStyle: style } : entry;
}

/**
 * A listing as customers see it, from the offer banner to the timeline: the body of
 * /businesses/<slug>, and of the owner's private preview (/dashboard/me), so the two can't
 * drift apart. It shows only what the owner shows (publicDetails: phone, email, hours, the
 * street address) and only the photos it's given.
 */
export default function ListingSections({ listing, photos, offerings, discount, afterHero }: ListingSectionsProps) {
  const details = publicDetails(listing);
  const mapsUrl = details.streetAddress ? mapsSearchUrl(details.streetAddress) : null;
  // The main photo leads the page (or the first gallery photo); the gallery doesn't repeat it.
  const { hero, gallery } = chooseHero(photos);
  const heroPhoto = hero && toCardPhoto(hero);
  // A tall hero photo has the address, hours and buttons beside it on a computer.
  const beside = !!heroPhoto && heroShape(heroPhoto) === "tall";
  // Optional, beside the name (API 074).
  const logo = photos.find((p) => p.photo_type === "logo");
  const ownerPhoto = photos.find((p) => p.photo_type === "owner");
  // Beside About on a computer, first in the photo row on a phone: the feature photo (API
  // 060), or else the first gallery photo, so every listing with photos has one there
  // (Tessa, Dec 2026). On a computer the photo row then doesn't repeat it.
  const featurePhoto = photos.find((p) => p.photo_type === "feature") ?? gallery[0];
  const rowPhotos = featurePhoto ? gallery.filter((p) => p.id !== featurePhoto.id) : gallery;
  const timeline = timelineEntries(listing, photos);
  const ownerBio = listing.about_owner?.trim();

  return (
    <>
      {discount && <DiscountBanner slug={listing.slug} discount={discount} />}

      <ListingIntro listing={listing} details={details} mapsUrl={mapsUrl} beside={beside} logo={logo ? toCardPhoto(logo) : null} />

      <HeroPhoto
        name={listing.name}
        photo={heroPhoto}
        pilot={!!listing.pilot_business}
        listing={listing}
        beside={beside && <IntroBeside listing={listing} details={details} mapsUrl={mapsUrl} />}
      />
      {afterHero}

      <AboutSection description={listing.description} featurePhoto={featurePhoto ? toCardPhoto(featurePhoto) : null} businessName={listing.name} />
      <Offerings names={offerings} />

      {/* The shops that carry this business, and (one line) the brands this shop carries (API 061). */}
      <WhereToFindUs businessName={listing.name} stockists={listing.stockists ?? []} hasStorefront={!!details.streetAddress} />
      <CarriedBrands brands={listing.carried_brands ?? []} />

      <BusinessGallery
        photos={rowPhotos.map((p) => ({ id: p.id, ...toCardPhoto(p) }))}
        phoneLead={featurePhoto ? { id: featurePhoto.id, ...toCardPhoto(featurePhoto) } : null}
        businessName={listing.name}
      />

      {ownerBio && (
        <OwnerSection bio={ownerBio} photoUrl={ownerPhoto?.photo_url ?? null} photoStyle={focusStyle(ownerPhoto)} businessName={listing.name} multipleOwners={!!listing.multiple_owners} />
      )}

      {timeline.length > 0 && <TimelineSection entries={timeline} visitHref={mapsUrl ?? listing.website_url} businessName={listing.name} />}
    </>
  );
}
