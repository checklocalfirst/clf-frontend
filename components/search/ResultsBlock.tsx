import Link from "next/link";
import ListingPhotoPlaceholder from "@/components/listing/ListingPhotoPlaceholder";
import StoredPhoto from "@/components/photos/StoredPhoto";
import { formatMiles, type CardPhoto, type EnrichedBusiness } from "@/lib/directory";
import { placeLine } from "@/lib/listing/address";

export const UNCATEGORIZED_LABEL = "Uncategorized";
const NEW_LABEL = "New here";

const BR_TAG_PATTERN = /<br\s*\/?>/gi;

function stripBrTags(text: string): string {
  return text.replace(BR_TAG_PATTERN, " ").trim();
}

// Card previews show only the first sentence so a business with a long description
// doesn't stretch its card taller than the others — line-clamp then caps height in
// case that one sentence is itself long enough to wrap onto extra lines.
function firstSentence(text: string): string {
  const stripped = stripBrTags(text);
  const match = stripped.match(/^[^.!?]*[.!?]/);
  return match ? match[0].trim() : stripped;
}

/** "Reno, NV · 2.4 mi", with whichever of the two the card has. */
function whereLine(card: Pick<ResultCard, "location" | "distanceMiles">): string {
  return [card.location, card.distanceMiles != null ? formatMiles(card.distanceMiles) : null].filter(Boolean).join(" · ");
}

export interface ResultCard {
  name: string;
  category: string;
  /** "Reno, NV" or "Online"; null when the business has no location to show. */
  location: string | null;
  description: string;
  photo: CardPhoto | null;
  isNew: boolean;
  href: string;
  distanceMiles?: number;
  addressLabel?: string;
  /** From the business's `has_photos_in_review`: picks the placeholder's wording. */
  photosInReview: boolean;
}

/** A listing from GET /businesses as a card. */
export function businessCard(b: EnrichedBusiness): ResultCard {
  return {
    name: b.name,
    category: b.categoryNames[0] ?? UNCATEGORIZED_LABEL,
    location: placeLine(b),
    description: b.description ?? "No description yet.",
    photo: b.primary_photo,
    isNew: b.isNew,
    href: `/businesses/${b.slug}`,
    addressLabel: b.address_label?.trim() || undefined,
    photosInReview: b.has_photos_in_review === true,
  };
}

/**
 * Results as photo cards, two across on phones, three from md and
 * four on a wide screen (`oneRow`: all six in one row there), with a short row centered. Square, so a logo used as the main photo shows whole. Shared by the search page
 * (main results, "Related results", the no-match fallback) and the category pages. One set of
 * markup for every screen size, so each photo loads once.
 * `firstIsMain`: the first card's photo is the likely largest paint, so it loads first.
 */
export default function ResultsBlock({ cards, firstIsMain = false, oneRow = false }: { cards: ResultCard[]; firstIsMain?: boolean; oneRow?: boolean }) {
  return (
    <ul className="flex flex-wrap justify-center gap-x-4 gap-y-9 md:gap-x-6 md:gap-y-12">
      {cards.map((card, i) => {
        const where = whereLine(card);
        return (
          <li key={card.href} className={`w-[calc((100%-16px)/2)] md:w-[calc((100%-48px)/3)] ${oneRow ? "min-[112.5rem]:w-[calc((100%-120px)/6)]" : "2xl:w-[calc((100%-72px)/4)]"}`}>
            <Link href={card.href} className="group flex flex-col gap-3 md:gap-4">
              <span className="relative block aspect-square overflow-hidden rounded-[12px] bg-warm-gray">
                {card.photo ? (
                  <StoredPhoto
                    photo={card.photo}
                    alt=""
                    // The widths above, less the page's edges.
                    sizes={`${oneRow ? "(min-width: 1800px) 15vw" : "(min-width: 1536px) 23vw"}, (min-width: 768px) 30vw, 45vw`}
                    important={firstIsMain && i === 0}
                  />
                ) : (
                  <ListingPhotoPlaceholder listing={{ has_photos_in_review: card.photosInReview }} />
                )}
                {card.isNew && (
                  <span className="absolute bottom-2 left-2 md:bottom-3 md:left-3 rounded-full bg-forest-dark/85 px-3 py-1 md:py-1.5 font-mono text-[12px] md:text-[13px] text-cream-warm">
                    {NEW_LABEL}
                  </span>
                )}
              </span>
              <span className="flex flex-col gap-1 md:gap-1.5 break-words">
                <span className="font-display font-bold text-[17px] md:text-[21px] leading-[1.3] md:tracking-[-0.4px] text-brown underline decoration-transparent underline-offset-4 group-hover:decoration-current">
                  {card.name}
                </span>
                <span className="font-body text-[15px] md:text-[16px] leading-[1.5] text-terracotta-ink">{card.category}</span>
                {card.addressLabel && <span className="font-body text-[15px] md:text-[16px] leading-[1.5] text-brown">{card.addressLabel}</span>}
                {where && <span className="font-body text-[15px] md:text-[16px] leading-[1.5] text-tan-ink">{where}</span>}
                {/* Left out on phones, where a half-width column would make every card tall. */}
                <span className="hidden md:line-clamp-3 font-body text-[17px] leading-[1.55] text-brown">{firstSentence(card.description)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
