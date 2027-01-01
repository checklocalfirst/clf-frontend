import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { PAGE_TITLE_CLASS } from "@/lib/pageTitle";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";

/**
 * The pieces the two membership pages and the About page are built from, so all three keep the
 * same look. The membership pages also share a path: a button at the top
 * that jumps to the plans, the story, then the plans.
 */

/** The plans section's id: the top button jumps here, and so can a link (…/businesses#plans). */
export const PLANS_ID = "plans";

const PILL =
  "inline-flex items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[18px] text-center transition-colors";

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

/**
 * The top of a page: its heading, one line under it, and as little else as possible. Every page
 * built from these sections starts with it, so the tops share one size and spacing.
 */
export function PageTop({ title, intro, children }: { title: string; intro: ReactNode; children?: ReactNode }) {
  return (
    <section className="bg-cream-warm px-5 md:px-10 lg:page-x pt-12 md:pt-16 pb-12 md:pb-16">
      <div className="flex flex-col items-center gap-6 text-center">
        <h1 className={PAGE_TITLE_CLASS}>{title}</h1>
        <p className="font-body text-[20px] md:text-[24px] leading-[1.5] text-balance text-brown">{intro}</p>
        {children}
      </div>
    </section>
  );
}

/** One warm cream background on every page; only forest and terracotta bands break it up (Tessa, Dec 2026). */
export function Section({ id, tone = "bg-cream-warm", children }: { id?: string; tone?: string; children: ReactNode }) {
  return (
    // scroll-mt: the phone header is sticky, and would cover the heading after the jump.
    <section id={id} className={`${tone} scroll-mt-[66px] md:scroll-mt-0 px-5 md:px-10 lg:page-x py-14 md:py-20`}>
      {children}
    </section>
  );
}

/** `title` as a list puts each sentence on its own line. */
export function SectionHeading({ title, children, light = false }: { title: string | readonly string[]; children?: ReactNode; light?: boolean }) {
  const lines = typeof title === "string" ? [title] : title;
  return (
    <div className="mx-auto flex flex-col gap-4 not-last:mb-9 md:not-last:mb-14 text-center">
      <h2 className={`font-display font-bold text-[28px] md:text-[40px] leading-[1.15] tracking-[-0.5px] text-balance ${light ? "text-cream-warm" : "text-brown"}`}>
        {lines.map((line, i) => (
          <span key={line} className="block">
            {i > 0 && " "}
            {line}
          </span>
        ))}
      </h2>
      {children && <p className={`mx-auto max-w-[920px] font-body text-[19px] md:text-[22px] leading-[1.6] text-balance ${light ? "text-cream-warm" : "text-brown"}`}>{children}</p>}
    </div>
  );
}

/** The business's name in the corner of its photo. */
function PhotoName({ children }: { children: ReactNode }) {
  return (
    <span className="absolute bottom-3 left-3 rounded-full bg-forest-dark/85 px-3 py-1.5 font-body text-[16px] md:text-[17px] text-cream-warm group-hover:underline">
      {children}
    </span>
  );
}

export interface PhotoStory {
  heading: string;
  body: string;
  /** `focus` is the CSS object-position that keeps faces inside the crop. `tall` gives an upright photo a taller box, so less is cut off. */
  photo: { src: string; alt: string; focus?: string; tall?: boolean };
  /** Whose photo it is: the photo links to their listing, with the name in its corner. */
  business?: { name: string; slug: string };
}

const PANELS = ["bg-forest", "bg-terracotta-ink"];

/** Photos and blocks of color, edge to edge like a checkerboard on a computer; photo then text on phones. */
export function PhotoStories({ stories }: { stories: readonly PhotoStory[] }) {
  return (
    <div className="overflow-hidden rounded-[20px]">
      {stories.map((story, i) => (
        <div key={story.heading} className="grid md:grid-cols-2">
          <StoryPhoto story={story} className={i % 2 === 1 ? "md:order-2" : ""} />
          <div className={`flex flex-col justify-center gap-4 p-7 md:p-8 lg:p-12 2xl:px-20 text-cream-warm ${PANELS[i % PANELS.length]}`}>
            <h3 className="font-display font-bold text-balance text-[22px] lg:text-[26px] 2xl:text-[34px] leading-[1.2] tracking-[-0.5px]">{story.heading}</h3>
            <p className="font-body text-pretty text-[19px] lg:text-[21px] 2xl:text-[24px] leading-[1.6]">{story.body}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

function StoryPhoto({ story: { photo, business }, className }: { story: PhotoStory; className: string }) {
  const frame = `relative block overflow-hidden ${photo.tall ? "aspect-[8/7]" : "aspect-[4/3] md:aspect-auto md:min-h-[420px] 2xl:min-h-[560px]"} bg-forest-dark ${className}`;
  const image = (
    <Image
      src={photo.src}
      alt={photo.alt}
      fill
      sizes="(min-width: 768px) 50vw, 100vw"
      className="object-cover"
      style={{ objectPosition: photo.focus ?? "center" }}
    />
  );
  if (!business) return <div className={frame}>{image}</div>;
  return (
    <Link href={`/businesses/${business.slug}`} className={`group ${frame}`}>
      {image}
      <PhotoName>{business.name}</PhotoName>
    </Link>
  );
}

/** Three photos joined edge to edge, under the green band near the top of each membership page. */
export function PhotoStrip({ photos }: { photos: readonly (PhotoStory["photo"] & Pick<PhotoStory, "business">)[] }) {
  const frame = "relative block aspect-[2/3] md:aspect-[4/5] 2xl:aspect-square bg-warm-gray";
  return (
    <div className="mb-14 md:mb-20 grid w-full grid-cols-3 overflow-hidden rounded-[20px]">
      {photos.map(({ src, alt, focus, business }) => {
        const image = <Image src={src} alt={alt} fill sizes="33vw" className="object-cover" style={{ objectPosition: focus }} />;
        if (!business) return <div key={src} className={frame}>{image}</div>;
        return (
          <Link key={src} href={`/businesses/${business.slug}`} aria-label={business.name} className={`group ${frame}`}>
            {image}
            {/* A third of a phone is too narrow for a name. */}
            <span className="hidden md:block">
              <PhotoName>{business.name}</PhotoName>
            </span>
          </Link>
        );
      })}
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

/** Photo cards that link to listings: two across on phones, or one when `portraits` (big, with the name in the corner). */
export function PhotoCards({ cards, portraits = false }: { cards: readonly PhotoCard[]; portraits?: boolean }) {
  return (
    <ul className={`grid gap-x-4 gap-y-7 md:gap-6 md:grid-cols-3 ${portraits ? "" : "grid-cols-2"}`}>
      {cards.map((card) => (
        <li key={card.slug}>
          <Link href={`/businesses/${card.slug}`} className="group flex flex-col gap-3">
            <span className={`relative block overflow-hidden rounded-[12px] bg-warm-gray ${portraits ? "aspect-square md:aspect-[4/5] 2xl:aspect-square" : "aspect-square md:aspect-[4/3]"}`}>
              <Image
                src={card.photo}
                unoptimized={skipsImageOptimiser(card.photo)}
                alt=""
                fill
                sizes={portraits ? "(min-width: 768px) 33vw, 100vw" : "(min-width: 768px) 33vw, 50vw"}
                className="object-cover"
                style={{ objectPosition: card.focus ?? "center" }}
              />
              {portraits && <PhotoName>{card.title}</PhotoName>}
            </span>
            {card.detail && <span className="font-display font-bold text-[18px] lg:text-[20px] lg:tracking-[-0.4px] leading-[1.3] text-terracotta-ink">{card.detail}</span>}
            {!portraits && (
              <span className="font-body text-[17px] md:text-[18px] text-brown underline decoration-transparent group-hover:decoration-current">
                {card.title}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Bullet points that open with a bold phrase and carry straight on. */
export function BoldList({ items }: { items: readonly { title: string; body: string }[] }) {
  return (
    <ul className="mx-auto flex max-w-[1000px] list-disc flex-col gap-5 pl-6 marker:text-terracotta-ink">
      {items.map(({ title, body }) => (
        <li key={title} className="pl-2 font-body text-[19px] md:text-[21px] leading-[1.6] text-brown">
          <strong className="font-bold">{title}.</strong> {body}
        </li>
      ))}
    </ul>
  );
}

/** Three steps side by side, in order. Without `numbered`, three points in no order. */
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
          <h3 className="font-display font-bold text-[22px] md:text-[24px] leading-[1.3] text-brown">{step.title}</h3>
          <p className="font-body text-[19px] md:text-[20px] 2xl:text-[22px] leading-[1.6] text-brown">{step.body}</p>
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
          <span className="text-[18px]"> / month</span>
        </p>
        <p className={`font-body text-[19px] leading-[1.5] ${ink}`}>{pitch}</p>
      </div>
      <ul className="flex flex-col gap-4">
        {perks.map((perk) => (
          <li key={perk.title} className={`flex gap-3 font-body text-[18px] 2xl:text-[20px] leading-[1.5] ${ink}`}>
            <span aria-hidden="true" className="font-bold">
              ✓
            </span>
            <span>
              <strong className="font-bold">{perk.title}.</strong> {perk.detail}
            </span>
          </li>
        ))}
      </ul>
      {footnote && <p className={`font-body font-bold text-[18px] ${ink}`}>{footnote}</p>}
      <div className="mt-auto flex flex-col">{children}</div>
    </div>
  );
}
