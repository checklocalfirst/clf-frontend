import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RoleAwareLink from "@/components/RoleAwareLink";
import {
  PhotoCards,
  PhotoStories,
  PRIMARY_BUTTON,
  Section,
  SectionHeading,
  Steps,
  type PhotoCard,
  type PhotoStory,
} from "@/components/membership/sections";
import { getBusinesses } from "@/lib/directory";

export const metadata: Metadata = {
  title: "About",
  description:
    "The story behind Check Local First — why we built a directory dedicated to helping Reno shoppers find and support independently owned businesses.",
  alternates: { canonical: "/about" },
};

// The owners section leaves out a business once its listing is gone (see currentOwners).
export const revalidate = 60;

// Built from the same pieces as the membership pages, so the three look like one set.
const COPY = {
  heading: "It Started With a Toilet Brush",
  intro: "Friends kept texting me to ask where to buy certain products locally. So I built a place to look.",
  search: "Find something local",
  askHeading: "You Don't Have to Quit Amazon",
  ask: "(You really should, though.) We get it, it's hard. But hard things start with changing one small habit, and then building on it.",
  askAnswer: "So start with this one: check local first.",
  storyHeading: "Tessa's Story",
  story: "My name is Tessa and I own The Nest, a vintage boutique right here in Reno.",
  ownersHeading: "This Is Who Gets Your Money",
  owners: "Not a handful of billionaires. Your neighbors.",
  stepsHeading: "Here's All We Ask",
  closingHeading: "Call Me a Crazy Optimist",
  closing: "But I believe a lot of the world's problems can be solved by shifting our focus to our local communities. I hope you'll join me.",
  signature: "Tessa Miller, Founder",
  join: "Join the community",
};

// Tessa's own words, shortened from the longer story this page used to carry. Show Tessa
// any new wording before it goes live.
const STORY: readonly PhotoStory[] = [
  {
    heading: "We Used to Go See People",
    body: "I've been in business in this area for over 20 years now. I've seen us go from looking up mom and pop businesses in the phone book, and going to them in the flesh, to getting cheap crap delivered to our doors.",
    photo: { src: "/renomarket.JPG", alt: "Shoppers strolling past the tents at a Reno street market", focus: "50% 65%" },
  },
  {
    heading: "Then I Made a List",
    body: "It was a local holiday shopping guide called the Reno Nice List, and people loved it. I got a boost from realizing how many of us want to support our neighbors instead of greedy billionaires.",
    photo: { src: "/basket.JPG", alt: "A shopper carrying a basket of fresh vegetables", focus: "50% 60%" },
  },
  {
    heading: "Then Came the Texts",
    body: "Toilet brushes. Non-toxic hand soap. All sorts of random necessities. It got me thinking that if you could search for these things, you'd be more likely to shop small and local.",
    photo: { src: "/about-nest-shelves.jpg", alt: "Shelves of vintage kitchenware and household goods at The Nest" },
    business: { name: "The Nest", slug: "the-nest" },
  },
  {
    heading: "I Don't Go Down Easy",
    body: "I'm a single mom and a small business owner, and I keep seeing my fellow business owner friends go out of business. I am not the type to go down without a fight. This isn't just a schtick for me. It's a way of life.",
    photo: { src: "/about-nest-storefront.jpg", alt: "Tessa Miller standing in front of The Nest, hands on hips", focus: "52% 50%" },
    business: { name: "The Nest", slug: "the-nest" },
  },
];

const OWNERS: readonly PhotoCard[] = [
  { title: "Little Lupine Bakery", slug: "little-lupine-bakery", photo: "/membership/little-lupine-owners.jpg", focus: "50% 58%" },
  { title: "Black Hole Body Piercing", slug: "black-hole-body-piercing", photo: "/membership/black-hole-body-piercing.jpg", focus: "50% 30%" },
  { title: "The Radish Hotel", slug: "the-radish-hotel", photo: "/membership/radish-hotel.jpg", focus: "50% 32%" },
];

const STEPS = [
  { title: "Look here first", body: "Need something? Search for it here before you order it." },
  { title: "If we have it, go", body: "Walk in, say hi, and meet the person who made it or picked it out." },
  { title: "If we don't, no guilt", body: "Buy it wherever you need to. Then check here again next time." },
];

/** OWNERS whose listing is still public, or all of them when the API can't say. */
async function currentOwners(): Promise<readonly PhotoCard[]> {
  const live = new Set((await getBusinesses().catch(() => [])).map((b) => b.slug));
  const current = OWNERS.filter((o) => live.has(o.slug));
  return current.length > 0 ? current : OWNERS;
}

export default async function AboutPage() {
  const owners = await currentOwners();

  return (
    <>
      <Header />
      <main>
        <section className="bg-cream-warm px-5 md:px-10 pt-12 md:pt-20 pb-14 md:pb-24">
          <div className="mx-auto w-full max-w-[1120px] flex flex-col items-center gap-6 text-center">
            <h1 className="font-display font-bold text-[34px] md:text-[56px] leading-[1.1] tracking-[-1px] text-balance text-brown">{COPY.heading}</h1>
            <p className="font-body text-[20px] md:text-[24px] leading-[1.5] text-balance text-brown">{COPY.intro}</p>
            <p className="font-body text-[15px] md:text-[16px] leading-[1.5] text-balance text-brown">
              (Fun fact: you can get a toilet brush at{" "}
              <Link href="/businesses/the-waste-less-shop" className="underline hover:text-forest-dark">
                The Waste Less Shop
              </Link>
              .)
            </p>
            <Link href="/search" className={PRIMARY_BUTTON}>
              {COPY.search}
            </Link>
            <div className="relative mt-6 md:mt-8 w-full aspect-square md:aspect-[16/9] overflow-hidden rounded-[20px] bg-warm-gray">
              <Image
                src="/vintagephone.avif"
                alt="Tessa Miller on a vintage sofa, talking on a yellow corded phone"
                fill
                preload
                sizes="(min-width: 1200px) 1120px, 100vw"
                className="object-cover"
                style={{ objectPosition: "56% 80%" }}
              />
            </div>
          </div>
        </section>

        <Section tone="bg-forest">
          <SectionHeading light title={COPY.askHeading}>
            {COPY.ask}
            <strong className="block mt-4 font-bold">{COPY.askAnswer}</strong>
          </SectionHeading>
        </Section>

        <Section>
          <SectionHeading title={COPY.storyHeading}>{COPY.story}</SectionHeading>
          <PhotoStories stories={STORY} />
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.ownersHeading}>{COPY.owners}</SectionHeading>
          <PhotoCards portraits cards={owners} />
        </Section>

        <Section>
          <SectionHeading title={COPY.stepsHeading} />
          <Steps steps={STEPS} />
        </Section>

        <Section tone="bg-terracotta-ink">
          <SectionHeading light title={COPY.closingHeading}>
            {COPY.closing}
            <strong className="block mt-4 font-bold">{COPY.signature}</strong>
          </SectionHeading>
          <p className="text-center">
            <RoleAwareLink
              cta="sign-up"
              className="inline-flex items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[16px] bg-cream-warm text-terracotta-ink hover:bg-white transition-colors"
            >
              {COPY.join}
            </RoleAwareLink>
          </p>
        </Section>
      </main>
      <Footer />
    </>
  );
}
