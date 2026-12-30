import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";

/**
 * The pieces both membership pages are built from (/membership/businesses and
 * /membership/locals), so they keep the same look and the same path: a button at the top
 * that jumps to the plans, the story, then the plans.
 */

/** The plans section's id: the top button jumps here, and so can a link (…/businesses#plans). */
export const PLANS_ID = "plans";

const PILL =
  "inline-flex items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[16px] text-center transition-colors";

export const PRIMARY_BUTTON = `${PILL} bg-terracotta-ink text-white hover:bg-terracotta-hover`;
export const SECONDARY_BUTTON = `${PILL} border-2 border-forest text-forest hover:bg-forest hover:text-white`;

/** A plain anchor, so it works before the page's JavaScript loads. */
export function JumpToPlans({ children }: { children: ReactNode }) {
  return (
    <a href={`#${PLANS_ID}`} className={PRIMARY_BUTTON}>
      {children}
      <span aria-hidden="true" className="ml-2">
        ↓
      </span>
    </a>
  );
}

export function Section({ id, tone = "bg-cream-warm", children }: { id?: string; tone?: string; children: ReactNode }) {
  return (
    // scroll-mt: the phone header is sticky, and would cover the heading after the jump.
    <section id={id} className={`${tone} scroll-mt-[66px] md:scroll-mt-0 px-5 md:px-10 lg:px-16 py-14 md:py-20`}>
      <div className="mx-auto w-full max-w-[1120px]">{children}</div>
    </section>
  );
}

export function SectionHeading({ title, children, light = false }: { title: string; children?: ReactNode; light?: boolean }) {
  return (
    <div className="mx-auto flex flex-col gap-4 not-last:mb-9 md:not-last:mb-14 max-w-[820px] text-center">
      <h2 className={`font-display font-bold text-[28px] md:text-[40px] leading-[1.15] tracking-[-0.5px] text-balance ${light ? "text-cream-warm" : "text-brown"}`}>
        {title}
      </h2>
      {children && <p className={`font-body text-[17px] md:text-[19px] leading-[1.6] text-balance ${light ? "text-cream-text" : "text-brown"}`}>{children}</p>}
    </div>
  );
}

export interface PhotoRowItem {
  heading: string;
  body: string;
  /** `focus` is the CSS object-position that keeps faces inside the square crop. */
  photo: { src: string; alt: string; focus?: string };
  /** Whose photo it is, linked to their listing. */
  credit?: { name: string; slug: string };
}

/** Text beside a square photo, switching sides on desktop; photo first on phones. */
export function PhotoRows({ rows }: { rows: readonly PhotoRowItem[] }) {
  return (
    <div className="flex flex-col gap-14 md:gap-20">
      {rows.map(({ heading, body, photo, credit }, i) => (
        <div key={heading} className="grid md:grid-cols-2 gap-6 md:gap-16 items-center">
          <figure className={`flex flex-col gap-2 ${i % 2 === 1 ? "md:order-2" : ""}`}>
            <div className="relative aspect-square rounded-[12px] overflow-hidden bg-warm-gray">
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                sizes="(min-width: 768px) 530px, 100vw"
                className="object-cover"
                style={{ objectPosition: photo.focus ?? "center" }}
              />
            </div>
            {credit && (
              <figcaption className="font-body text-[14px] text-forest-body">
                <Link href={`/businesses/${credit.slug}`} className="underline hover:text-forest-dark">
                  {credit.name}
                </Link>
              </figcaption>
            )}
          </figure>
          <div className="flex flex-col gap-4">
            <h3 className="font-display font-bold text-[24px] md:text-[32px] leading-[1.2] tracking-[-0.5px] text-balance text-brown">{heading}</h3>
            <p className="font-body text-[17px] md:text-[19px] leading-[1.65] text-brown">{body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export interface PhotoCard {
  title: string;
  detail?: string;
  slug: string;
  photo: string;
  focus?: string;
}

/** Photo cards that link to listings: two across on phones, or one when `tall` (big portraits). */
export function PhotoCards({ cards, tall = false }: { cards: readonly PhotoCard[]; tall?: boolean }) {
  return (
    <ul className={`grid gap-x-4 gap-y-7 md:gap-6 md:grid-cols-3 ${tall ? "" : "grid-cols-2"}`}>
      {cards.map((card) => (
        <li key={card.slug}>
          <Link href={`/businesses/${card.slug}`} className="group flex flex-col gap-3">
            <span className={`relative block overflow-hidden rounded-[12px] bg-warm-gray ${tall ? "aspect-square md:aspect-[4/5]" : "aspect-square md:aspect-[4/3]"}`}>
              <Image
                src={card.photo}
                unoptimized={skipsImageOptimiser(card.photo)}
                alt=""
                fill
                sizes={tall ? "(min-width: 768px) 357px, 100vw" : "(min-width: 768px) 357px, 50vw"}
                className="object-cover"
                style={{ objectPosition: card.focus ?? "center" }}
              />
            </span>
            {card.detail && <span className="font-display font-bold text-[16px] md:text-[20px] leading-[1.3] text-terracotta-ink">{card.detail}</span>}
            <span className="font-body text-[15px] md:text-[16px] text-brown underline decoration-transparent group-hover:decoration-current">
              {card.title}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Three points side by side; `numbered` when they happen in that order. */
export function Steps({ steps, numbered = true }: { steps: readonly { title: string; body: string }[]; numbered?: boolean }) {
  const List = numbered ? "ol" : "ul";
  return (
    <List className="grid md:grid-cols-3 gap-8 md:gap-10">
      {steps.map((step, i) => (
        <li key={step.title} className="flex flex-col gap-3 border-t-2 border-forest pt-5">
          {numbered && (
            <span aria-hidden="true" className="font-display font-bold text-[28px] leading-none text-terracotta-ink">
              {i + 1}
            </span>
          )}
          <h3 className="font-display font-bold text-[20px] leading-[1.3] text-brown">{step.title}</h3>
          <p className="font-body text-[16px] md:text-[17px] leading-[1.6] text-brown">{step.body}</p>
        </li>
      ))}
    </List>
  );
}

/** One plan, with everything in it on show. `featured` is the dark one the eye goes to first. */
export function PlanCard({
  name,
  price,
  pitch,
  perks,
  footnote,
  featured = false,
  children,
}: {
  name: string;
  price: string;
  pitch: string;
  perks: readonly { title: string; detail: string }[];
  /** A last line under the perks, e.g. "And everything in Basic". */
  footnote?: string;
  featured?: boolean;
  /** The plan's button. */
  children: ReactNode;
}) {
  const ink = featured ? "text-cream-warm" : "text-brown";
  return (
    <div className={`flex flex-col gap-6 rounded-[20px] p-6 md:p-9 ${featured ? "bg-forest" : "bg-white border border-border"}`}>
      <div className="flex flex-col gap-2">
        <h3 className={`font-display font-bold text-[24px] ${ink}`}>{name}</h3>
        <p className={`font-body ${ink}`}>
          <span className="font-bold text-[38px] leading-none">{price}</span>
          <span className="text-[16px]"> / month</span>
        </p>
        <p className={`font-body text-[17px] leading-[1.5] ${ink}`}>{pitch}</p>
      </div>
      <ul className="flex flex-col gap-4">
        {perks.map((perk) => (
          <li key={perk.title} className={`flex gap-3 font-body text-[16px] leading-[1.5] ${ink}`}>
            <span aria-hidden="true" className="font-bold">
              ✓
            </span>
            <span>
              <strong className="font-bold">{perk.title}.</strong> {perk.detail}
            </span>
          </li>
        ))}
      </ul>
      {footnote && <p className={`font-body font-bold text-[16px] ${ink}`}>{footnote}</p>}
      <div className="mt-auto flex flex-col">{children}</div>
    </div>
  );
}
