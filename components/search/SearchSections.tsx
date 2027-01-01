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

/** The page's h1 and the search box, and as little else as possible (Tessa: simple, just start typing). */
export function SearchHero({ title, intro, query, nearby, oneLine = false }: { title: string; intro?: string; query?: string; nearby?: Nearby; /** Sizes a title of about 25 characters to fit one line on any phone. */ oneLine?: boolean }) {
  return (
    <section className="bg-cream-warm px-5 md:px-10 pt-10 md:pt-16 pb-9 md:pb-12">
      <div className="mx-auto w-full max-w-[1120px] flex flex-col items-center gap-5 md:gap-6 text-center">
        <h1 className={`max-w-full font-display font-bold ${oneLine ? "text-[min(7.2vw,32px)]" : "text-[32px]"} md:text-[52px] leading-[1.1] tracking-[-1px] text-balance break-words text-brown`}>{title}</h1>
        {intro && <p className="max-w-[920px] font-body text-[17px] md:text-[21px] leading-[1.5] text-balance text-brown">{intro}</p>}
        <SearchBar defaultValue={query} nearby={nearby} className="mt-1 md:mt-2 w-full max-w-[720px]" placeholder={PLACEHOLDER.long} shortPlaceholder={PLACEHOLDER.short} />
      </div>
    </section>
  );
}

/** Above a list of results: how many there are, then the location filter and anything about it. */
export function ResultsIntro({ children, controls }: { children: ReactNode; controls: ReactNode }) {
  return (
    <div className="mb-9 md:mb-12 flex flex-col items-center gap-4 text-center font-body text-[17px] md:text-[19px] leading-[1.6] text-brown">
      {children}
      {controls}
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
