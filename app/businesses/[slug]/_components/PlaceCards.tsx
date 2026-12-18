import Link from "next/link";
import ListingPhotoPlaceholder from "@/components/listing/ListingPhotoPlaceholder";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";

/** One card: a CLF listing (internal link) or a place's website (external link). */
export interface PlaceCard {
  key: string;
  name: string;
  /** "Gift shop · Reno", or the place's note. */
  subtitle: string;
  photo: CardPhoto | null;
  href: string;
  external: boolean;
}

function CardBody({ card }: { card: PlaceCard }) {
  return (
    <>
      <div className="relative aspect-[4/3] overflow-hidden bg-[#e8ebe6]">
        {card.photo ? (
          <StoredPhoto photo={card.photo} alt={card.name} sizes="(min-width: 768px) 30vw, 90vw" />
        ) : card.external ? (
          <div className="absolute inset-0 flex items-center justify-center bg-[#e8ebe6] p-4 text-center font-display font-bold text-[20px] md:text-[24px] text-[#596155]">
            {card.name}
          </div>
        ) : (
          <ListingPhotoPlaceholder listing={{}} />
        )}
      </div>
      <div className="flex flex-col gap-[4px] px-[18px] py-[16px]">
        <p className="font-display font-bold text-[18px] md:text-[20px] text-[#423926] leading-tight">{card.name}</p>
        {card.subtitle && <p className="font-body text-[14px] md:text-[15px] text-[#596155]">{card.subtitle}</p>}
        <p className="font-body text-[14px] md:text-[15px] text-terracotta-ink underline underline-offset-[3px] mt-[8px]">
          {card.external ? (
            <>
              Visit their website<span aria-hidden="true"> ↗</span>
              <span className="sr-only"> (opens in a new tab)</span>
            </>
          ) : (
            <>
              See their listing<span aria-hidden="true"> →</span>
            </>
          )}
        </p>
      </div>
    </>
  );
}

const cardCls =
  "block bg-white border border-[#dbe0d9] rounded-[16px] overflow-hidden shadow-[0px_8px_24px_0px_rgba(37,48,34,0.06)] hover:shadow-[0px_10px_28px_0px_rgba(37,48,34,0.14)] transition-shadow";

/**
 * A titled row of small cards linking to other listings or websites: "Where to find us" on a
 * brand's listing and "Local brands you'll find here" on a shop's. Three across on a
 * computer, one per row on a phone.
 */
export default function PlaceCards({
  id,
  title,
  intro,
  cards,
  footer,
}: {
  id?: string;
  title: string;
  intro?: string;
  cards: readonly PlaceCard[];
  footer?: string;
}) {
  return (
    <section id={id} aria-label={title} className="bg-[#faf6e9] px-[16px] md:px-[64px] pt-[32px] md:pt-[48px] pb-[32px] md:pb-[48px] scroll-mt-[24px]">
      <h2 className="font-display font-bold text-[26px] md:text-[48px] text-[#423926] tracking-[0.26px] md:tracking-[0.48px] leading-none uppercase">{title}</h2>
      {intro && <p className="font-body text-[14px] md:text-[18px] text-[rgba(66,57,38,0.8)] leading-[1.6] mt-[16px] md:mt-[24px]">{intro}</p>}
      {cards.length > 0 && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-[16px] md:gap-[28px] mt-[20px] md:mt-[28px]">
          {cards.map((card) => (
            <li key={card.key}>
              {card.external ? (
                <a href={card.href} target="_blank" rel="noopener noreferrer" className={cardCls}>
                  <CardBody card={card} />
                </a>
              ) : (
                <Link href={card.href} className={cardCls}>
                  <CardBody card={card} />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
      {footer && <p className="font-body text-[14px] md:text-[18px] text-[rgba(66,57,38,0.8)] leading-[1.6] mt-[20px] md:mt-[28px]">{footer}</p>}
    </section>
  );
}
