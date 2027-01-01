import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import SearchBar from "@/components/SearchBar";
import { Section, SectionHeading } from "@/components/membership/sections";
import { ibmPlexSans } from "@/lib/plexSans";
import { PREMIUM_PRICE_CENTS } from "@/lib/premium";
import type { Nearby } from "@/lib/search/nearby";

/**
 * The top and the bottom of the search page and the category pages, in the look the About and
 * membership pages share (components/membership/sections.tsx).
 */

/** You don't need to know a business's name: any item will do. Same words as the home page. */
const PLACEHOLDER = { long: "Search for anything you need...", short: "Search for anything..." };

const INVITE = {
  heading: "Check Local First and Save",
  body: `Members get discounts from Check Local First businesses for $${PREMIUM_PRICE_CENTS / 100} a month. One $20 coupon pays for two months of membership.`,
  button: "Become a member",
};

const PLAIN = "var(--font-ibm-plex-sans), system-ui, sans-serif";
const PLAIN_FONTS = {
  "--font-display": PLAIN,
  "--font-body": PLAIN,
  "--font-ibm-plex-mono": PLAIN,
  "--font-fragment-mono": PLAIN,
  fontFamily: PLAIN,
} as CSSProperties;

/**
 * The page between the header and footer, in the easy-to-read font. Tessa wants the typewriter
 * fonts only as a small accent, so shared pieces in here (the search box, section headings)
 * get the plain one too; `font-mono` is still the accent.
 */
export function SearchMain({ children }: { children: ReactNode }) {
  return (
    <main className={ibmPlexSans.variable} style={PLAIN_FONTS}>
      {children}
    </main>
  );
}

/**
 * The shared search box, bigger on these pages, where it's the main thing (Tessa: the box and its
 * words were too small). The button and the room beside it grow to match.
 */
const BIG_BOX = `w-full max-w-[900px] h-[58px]! rounded-full! md:h-[80px]!
  [&_input]:text-[18px] [&_input]:pr-[62px] md:[&_input]:text-[24px] md:[&_input]:pr-[88px] md:[&_input]:pl-[64px]
  md:[&>button:first-child]:left-[24px] [&_button_svg]:w-[18px] [&_button_svg]:h-[18px] md:[&_button_svg]:w-[24px] md:[&_button_svg]:h-[24px]
  [&>button:last-child]:w-[46px] [&>button:last-child]:h-[46px] [&>button:last-child]:rounded-full
  md:[&>button:last-child]:w-[66px] md:[&>button:last-child]:h-[66px]`;

/**
 * The page's h1 and the search box, and as little else as possible (Tessa: simple, just start
 * typing). `children` sit close under the box: a typed search's count and location filter.
 */
export function SearchHero({ title, intro, query, nearby, oneLine = false, children }: { title: string; intro?: string; query?: string; nearby?: Nearby; /** Sizes a title of about 25 characters to fit one line on any phone. */ oneLine?: boolean; children?: ReactNode }) {
  return (
    <section className="bg-cream-warm px-5 md:px-10 pt-10 md:pt-14 pb-9 md:pb-12">
      <div className="mx-auto w-full max-w-[1120px] flex flex-col items-center gap-5 md:gap-6 text-center">
        <h1 className={`max-w-full font-display font-bold ${oneLine ? "text-[min(7.2vw,32px)]" : "text-[32px]"} md:text-[52px] leading-[1.1] tracking-[-1px] text-balance break-words text-brown`}>{title}</h1>
        {intro && <p className="max-w-[920px] font-body text-[17px] md:text-[21px] leading-[1.5] text-balance text-brown">{intro}</p>}
        <SearchBar defaultValue={query} nearby={nearby} className={BIG_BOX} placeholder={PLACEHOLDER.long} shortPlaceholder={PLACEHOLDER.short} />
        {children}
      </div>
    </section>
  );
}

/** Above a list of results: how many there are beside the location filter, then any notes. */
export function ResultsIntro({ count, controls, children }: { count?: string; controls: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 text-center font-body text-[17px] md:text-[19px] leading-[1.6] text-brown">
      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
        {count && <p className="text-[19px] md:text-[21px] font-semibold">{count}</p>}
        {controls}
      </div>
      {children}
    </div>
  );
}

/** The last band, for shoppers: member discounts, and the membership page to join on. */
export function MemberInvite() {
  return (
    <Section tone="bg-terracotta-ink">
      <SectionHeading light title={INVITE.heading}>
        {INVITE.body}
      </SectionHeading>
      <p className="text-center">
        <Link
          href="/membership/locals"
          className="inline-flex items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[16px] bg-cream-warm text-terracotta-ink hover:bg-white transition-colors"
        >
          {INVITE.button}
        </Link>
      </p>
    </Section>
  );
}
