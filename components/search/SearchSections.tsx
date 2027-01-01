import type { ReactNode } from "react";
import Link from "next/link";
import { Section, SectionHeading } from "@/components/membership/sections";

/**
 * The top and the bottom of the search page and the category pages, in the look the About and
 * membership pages share (components/membership/sections.tsx).
 */

const INVITE = {
  heading: "Own a Local Business?",
  body: "Your neighbors are in here looking for what you sell, make or fix. Let them find you.",
  button: "Join as a business",
};

/** The page's h1 in the middle, then the search box and location controls (`children`). */
export function SearchHero({ title, intro, children }: { title: string; intro?: ReactNode; children: ReactNode }) {
  return (
    <section className="bg-cream-warm px-5 md:px-10 pt-10 md:pt-16 pb-9 md:pb-12">
      <div className="mx-auto w-full max-w-[1120px] flex flex-col items-center gap-5 md:gap-6 text-center">
        <h1 className="max-w-full font-display font-bold text-[32px] md:text-[52px] leading-[1.1] tracking-[-1px] text-balance break-words text-brown">{title}</h1>
        {intro && <p className="max-w-[920px] font-body text-[17px] md:text-[21px] leading-[1.5] text-balance text-brown">{intro}</p>}
        <div className="mt-1 md:mt-2 w-full max-w-[720px] flex flex-col gap-4">{children}</div>
      </div>
    </section>
  );
}

/** The last band, for owners: its button goes to the business membership page. */
export function BusinessInvite() {
  return (
    <Section tone="bg-terracotta-ink">
      <SectionHeading light title={INVITE.heading}>
        {INVITE.body}
      </SectionHeading>
      <p className="text-center">
        <Link
          href="/membership/businesses"
          className="inline-flex items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[16px] bg-cream-warm text-terracotta-ink hover:bg-white transition-colors"
        >
          {INVITE.button}
        </Link>
      </p>
    </Section>
  );
}
