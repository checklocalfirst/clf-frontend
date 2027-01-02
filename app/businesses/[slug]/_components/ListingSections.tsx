import type { ReactNode } from "react";
import BusinessGallery from "@/components/BusinessGallery";
import { toCardPhoto, type CardPhoto, type Photo } from "@/lib/directory";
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

type Where = "computer" | "phone";

/**
 * What fills each photo's frame while someone adds photos (EditableListing), in place of the
 * photo. `where` is for places drawn once for computers and once for phones. With these, the
 * page doesn't borrow a gallery photo for an empty place, so each place shows what it needs.
 */
export interface ListingSlots {
  /** The main photo as it is, since its shape decides the frame. */
  mainPhoto: CardPhoto | null;
  main: ReactNode;
  logo: (where: Where) => ReactNode;
  feature: ReactNode;
  /** The whole photo row. */
  gallery: ReactNode;
  portrait: (where: Where) => ReactNode;
  timeline: (where: Where, slot: 1 | 2 | 3) => ReactNode;
}

/** Words shown in place of the owner's own, with a line above them saying what they are. */
export interface ListingWords {
  about?: { text: string; note: ReactNode };
  owner?: { text: string; note: ReactNode };
}

/** Where the owner's story goes, while there's none and photos are being added. */
const NO_STORY_YET = "Your story shows here once you've written it.";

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
  slots?: ListingSlots;
  /** While adding photos to a new listing: example write-ups (components/listing/edit/exampleWords.tsx). */
  words?: ListingWords;
}

/** The Premium timeline's entries, each with its milestone's approved photo if there is one. */
export function timelineEntries(listing: PublicListing, photos: Photo[], slots?: ListingSlots): TimelineEntry[] {
  if (listing.business_tier !== "premium") return [];
  const milestones = [
    [1, listing.timeline_year_1, listing.timeline_description_1],
    [2, listing.timeline_year_2, listing.timeline_description_2],
    [3, listing.timeline_year_3, listing.timeline_description_3],
  ] as const;
  return milestones.flatMap(([slot, year, description]) =>
    // String(): newer APIs send the year as a number.
    year && description
      ? [
          {
            ...milestone(
              String(year),
              description,
              photos.find((p) => p.photo_type === "timeline" && p.timeline_slot === slot),
            ),
            ...(slots && { slot: (where: Where) => slots.timeline(where, slot) }),
          },
        ]
      : [],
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
export default function ListingSections({ listing, photos, offerings, discount, afterHero, slots, words }: ListingSectionsProps) {
  const details = publicDetails(listing);
  const mapsUrl = details.streetAddress ? mapsSearchUrl(details.streetAddress) : null;
  // The main photo leads the page (or the first gallery photo); the gallery doesn't repeat it.
  const { hero, gallery } = chooseHero(photos);
  const heroPhoto = slots ? slots.mainPhoto : hero && toCardPhoto(hero);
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
  const timeline = timelineEntries(listing, photos, slots);
  const ownerBio = words?.owner?.text || listing.about_owner?.trim() || (slots && NO_STORY_YET);

  return (
    <>
      {discount && <DiscountBanner slug={listing.slug} discount={discount} />}

      <ListingIntro listing={listing} details={details} mapsUrl={mapsUrl} beside={beside} logo={logo ? toCardPhoto(logo) : null} logoSlot={slots?.logo} />

      <HeroPhoto
        name={listing.name}
        photo={heroPhoto}
        pilot={!!listing.pilot_business}
        listing={listing}
        slot={slots?.main}
        beside={beside && <IntroBeside listing={listing} details={details} mapsUrl={mapsUrl} />}
      />
      {afterHero}

      <AboutSection
        description={words?.about?.text ?? listing.description}
        note={words?.about?.note}
        featurePhoto={featurePhoto ? toCardPhoto(featurePhoto) : null}
        featureSlot={slots?.feature || undefined}
        businessName={listing.name}
      />
      <Offerings names={offerings} />

      {/* The shops that carry this business, and (one line) the brands this shop carries (API 061). */}
      <WhereToFindUs businessName={listing.name} stockists={listing.stockists ?? []} hasStorefront={!!details.streetAddress} />
      <CarriedBrands brands={listing.carried_brands ?? []} />

      {slots ? (
        slots.gallery
      ) : (
        <BusinessGallery
          photos={rowPhotos.map((p) => ({ id: p.id, ...toCardPhoto(p) }))}
          phoneLead={featurePhoto ? { id: featurePhoto.id, ...toCardPhoto(featurePhoto) } : null}
          businessName={listing.name}
        />
      )}

      {ownerBio && (
        <OwnerSection
          bio={ownerBio}
          note={words?.owner?.note}
          photoUrl={ownerPhoto?.photo_url ?? null}
          photoStyle={focusStyle(ownerPhoto)}
          photoSlot={slots?.portrait}
          businessName={listing.name}
          multipleOwners={!!listing.multiple_owners}
        />
      )}

      {timeline.length > 0 && <TimelineSection slug={listing.slug} entries={timeline} visitHref={mapsUrl ?? listing.website_url} visitLabel={mapsUrl ? "Visit Us" : "Visit Website"} visitEvent={mapsUrl ? "address_click" : "website_click"} businessName={listing.name} />}
    </>
  );
}
