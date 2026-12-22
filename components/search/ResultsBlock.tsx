import Link from "next/link";
import ListingPhotoPlaceholder from "@/components/listing/ListingPhotoPlaceholder";
import StoredPhoto from "@/components/photos/StoredPhoto";
import { formatMiles, type CardPhoto, type EnrichedBusiness } from "@/lib/directory";
import { placeLine } from "@/lib/listing/address";

export const UNCATEGORIZED_LABEL = "Uncategorized";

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

// First three results as large cards, the rest as a compact list. Shared by the search page
// (main results, "Related results", the no-match fallback) and the category pages. One set of markup for
// every screen size (it used to be two, which also meant two copies of every photo).
// `firstIsMain`: the first card's photo is the likely largest paint, so it loads first.
export default function ResultsBlock({ cards, firstIsMain = false }: { cards: ResultCard[]; firstIsMain?: boolean }) {
  const grid = cards.slice(0, 3);
  const list = cards.slice(3);

  return (
    <>
      {/* ── Grid cards: stacked on phones, three across from md ── */}
      <div className="flex flex-col md:flex-row gap-4 md:gap-6 mb-4 md:mb-6">
        {grid.map((card, i) => (
          <Link
            key={card.name}
            href={card.href}
            // Capped at a third of the row so 1–2 results don't stretch into giant square photos.
            className="md:flex-1 md:max-w-[calc((100%-48px)/3)] flex flex-col rounded-[12px] md:rounded-[16px] border border-[#dbe0d9] overflow-hidden bg-[#faf6e9] md:hover:shadow-md md:transition-shadow"
          >
            {/* Photo */}
            <div className="relative aspect-square w-full bg-[#c9d2cf] flex-shrink-0 overflow-hidden">
              {card.photo ? (
                <StoredPhoto
                  photo={card.photo}
                  alt={card.name}
                  // Page content is at most 1200px wide (1280 minus padding), 3 cards and 2 gaps.
                  sizes="(min-width: 1280px) 384px, (min-width: 768px) calc((100vw - 128px) / 3), calc(100vw - 40px)"
                  important={firstIsMain && i === 0}
                />
              ) : (
                <ListingPhotoPlaceholder listing={{ has_photos_in_review: card.photosInReview }} />
              )}
              {card.isNew && (
                <div className="absolute top-3 left-3 md:top-[14px] md:left-[14px] bg-[#2c4a34] px-2 py-1 md:px-[10px] md:py-[5px] rounded-[4px]">
                  <span className="font-mono font-semibold text-[10px] md:text-[11px] text-white uppercase">
                    NEWLY ADDED
                  </span>
                </div>
              )}
            </div>

            {/* Card Body */}
            <div className="flex flex-col gap-2 md:gap-[10px] p-4 md:p-6">
              <div className="bg-[#c9d2cf] self-start px-3 py-1 md:py-[5px] rounded-full">
                <span className="font-mono font-semibold text-[11px] md:text-[12px] text-[#423926] uppercase">
                  {card.category}
                </span>
              </div>
              <p className="font-display font-bold text-[16px] md:text-[20px] text-[#423926] uppercase underline leading-tight">
                {card.name}
              </p>
              {card.addressLabel && (
                <p className="font-mono font-semibold text-[12px] md:text-[13px] text-[#423926] -mb-[4px] md:-mb-[6px]">{card.addressLabel}</p>
              )}
              {(card.location || card.distanceMiles != null) && (
                <p className="font-mono text-[12px] md:text-[13px] text-tan-ink">
                  {whereLine(card)}
                </p>
              )}
              <p className="font-mono text-[13px] md:text-[14px] text-[#423926] leading-snug line-clamp-2">
                {firstSentence(card.description)}
              </p>
            </div>
          </Link>
        ))}
      </div>

      {/* ── List Items (desktop + mobile) ── */}
      <div className="flex flex-col">
        {list.map((item, i) => (
          <div key={item.name}>
            <Link
              href={item.href}
              className="flex gap-4 items-center py-3 md:py-[12px] group"
            >
              {/* Thumbnail */}
              <div className="relative w-[52px] h-[52px] md:w-[72px] md:h-[72px] flex-shrink-0 rounded-[8px] md:rounded-[12px] border border-[#dbe0d9] overflow-hidden bg-[#c9d2cf]">
                {item.photo ? (
                <StoredPhoto photo={item.photo} alt={item.name} sizes="(min-width: 768px) 72px, 52px" />
              ) : (
                <ListingPhotoPlaceholder listing={{ has_photos_in_review: item.photosInReview }} size="thumb" />
              )}
              </div>

              {/* Content */}
              <div className="flex flex-1 flex-col gap-[5px] min-w-0">
                {/* Name + Location */}
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display font-bold text-[15px] md:text-[18px] text-[#423926] uppercase underline leading-none truncate group-hover:text-[#2c4a34] transition-colors">
                    {item.name}
                  </p>
                  {(item.location || item.distanceMiles != null) && (
                    <p className="font-mono text-[12px] md:text-[13px] text-tan-ink whitespace-nowrap flex-shrink-0">
                      {whereLine(item)}
                    </p>
                  )}
                </div>
                {item.addressLabel && (
                  <p className="font-mono font-semibold text-[12px] md:text-[13px] text-[#423926] truncate">
                    {item.addressLabel}
                  </p>
                )}

                {/* Category tag */}
                <div className="bg-[#c9d2cf] self-start px-3 py-[4px] rounded-full">
                  <span className="font-mono font-bold text-[11px] md:text-[13px] text-[#423926] uppercase whitespace-nowrap">
                    {item.category}
                  </span>
                </div>

                {/* Description — hidden on mobile to keep list compact */}
                <p className="hidden md:block font-display font-bold text-[14px] text-[#423926] leading-snug line-clamp-2">
                  {firstSentence(item.description)}
                </p>
              </div>
            </Link>

            {/* Divider (skip after last) */}
            {i < list.length - 1 && (
              <div className="h-px bg-[#dbe0d9] w-full" />
            )}
          </div>
        ))}
      </div>
    </>
  );
}
