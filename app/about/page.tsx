import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScriptLine from "@/components/ScriptLine";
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
  intro: "Friends kept texting me to ask where to buy certain products locally. So I built a website that tells you.",
  search: "Find something local",
  askHeading: "You Don't Have to Quit Amazon",
  ask: "(You really should though.) I get it. It's hard. But hard things get easier when you change one small habit at a time.",
  askAnswer: "So start with this one: Check Local First.",
  storyHeading: "Tessa's Story",
  cheapHeading: "Cheap Crap Is Expensive",
  cheapAnswer: "Meanwhile somebody down the street is making it by hand because they love it and they care about making you something that lasts.",
  ownersHeading: "This Is Who Gets Your Money Instead",
  owners: "Not a handful of billionaires. Your neighbors.",
  perksHeading: "You're Going to Like This Better",
  closingHeading: "Every Movement Starts Small",
  closing: "Call me a crazy optimist but I believe a lot of the world's problems can be solved by shifting our focus to our local communities. It starts with one person changing one small thing. Then a neighbor does it too. Then a whole town.",
  closingAnswer: "It may have started with a toilet brush but let's see how far we can take it.",
  signature: "Tessa Miller, Founder",
  join: "Join the movement",
  ownerAsk: "Own a local business?",
  ownerLink: "Join as a business",
};

const THE_NEST = { name: "The Nest", slug: "the-nest" };

// Tessa's own words, shortened from the longer story this page used to carry. Show Tessa
// any new wording before it goes live.
const STORY: readonly PhotoStory[] = [
  {
    heading: "We Used to Interact in Person",
    body: "I've been in business in this area for over 20 years now. I've seen us go from looking up mom and pop businesses in the phone book and visiting them in the flesh to getting cheap crap delivered to our doors after one thoughtless \"add to cart\" click.",
    photo: { src: "/about-nest-inside.jpg", alt: "Vintage furniture, lamps and paintings inside The Nest" },
    business: THE_NEST,
  },
  {
    heading: "I Never Got on That Bandwagon",
    body: "I don't have an Amazon account and I've been in big box stores maybe a handful of times in the last decade — only in emergencies. My rule of thumb: if I can't find it locally, I probably don't really need it.",
    photo: { src: "/thenest.jpg", alt: "Tessa Miller waving in front of The Nest", focus: "50% 38%" },
    business: THE_NEST,
  },
  {
    heading: "Convenience Is Hard to Quit",
    body: "I can see how it would be easy to get addicted to it. So I made the Reno Nice List to make shopping local for the holidays easier. People loved it. It made me realize that many of us want to support our neighborhoods instead of billionaires. We've just forgotten how to do it.",
    photo: { src: "/basket.JPG", alt: "A shopper carrying a basket of fresh vegetables", focus: "50% 60%" },
  },
  {
    heading: "Then Came the Texts",
    body: "After that, my friends started asking me where to get all sorts of random things. The toilet brush. Non-toxic hand soap. It got me thinking: if you could easily search for what you need and know exactly where to go, you'd be more likely to shop small and local.",
    photo: { src: "/the-waste-less-shop.jpg", alt: "The Waste Less Shop's wooden sign above a row of glass bottles" },
    business: { name: "The Waste Less Shop", slug: "the-waste-less-shop" },
  },
  {
    heading: "I Couldn't Just Do Nothing",
    body: "Meanwhile I kept seeing my fellow business owners close their doors. I'm a single mom and a resilient small business owner. You won't see me complaining: I'm going to do something about it. Check Local First is that thing.",
    photo: { src: "/about-nest-storefront.jpg", alt: "Tessa Miller standing in front of The Nest, hands on hips", focus: "52% 50%" },
    business: THE_NEST,
  },
];

const OWNERS: readonly PhotoCard[] = [
  { title: "Little Lupine Bakery", slug: "little-lupine-bakery", photo: "/membership/little-lupine-owners.jpg", focus: "50% 58%" },
  { title: "Black Hole Body Piercing", slug: "black-hole-body-piercing", photo: "/membership/black-hole-body-piercing.jpg", focus: "50% 30%" },
  { title: "The Radish Hotel", slug: "the-radish-hotel", photo: "/membership/radish-hotel.jpg", focus: "50% 32%" },
];

// Tessa doesn't want this to feel like asking for anything: it's why you'd want to.
const PERKS = [
  { title: "You'll have it today", body: "No tracking number. No waiting around for a truck. You walk out with it in your hand." },
  { title: "You'll make a friend", body: "The first time, you're a customer. A few visits in, they're asking how your dog is doing." },
  { title: "You'll feel good about it", body: "Your money went to somebody you've met in the town you both live in." },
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
            <ScriptLine>{COPY.askAnswer}</ScriptLine>
          </SectionHeading>
        </Section>

        <Section>
          <SectionHeading title={COPY.storyHeading}>
            My name is Tessa and I own{" "}
            <Link href={`/businesses/${THE_NEST.slug}`} className="underline hover:text-forest-dark">
              {THE_NEST.name}
            </Link>
            , a vintage boutique right here in Reno.
          </SectionHeading>
          <PhotoStories stories={STORY} />
        </Section>

        {/* Cheap and mass-made here, then the people who make things with care right below */}
        <Section tone="bg-forest">
          <SectionHeading light title={COPY.cheapHeading}>
            It breaks so you buy it again. Then it breaks again. There&apos;s a name for that:{" "}
            <strong className="font-bold italic">planned obsolescence</strong>. It keeps us stuck in the rat race, working to
            replace things we already paid for. Not so convenient after all, is it?
            <strong className="block mt-4 font-bold">{COPY.cheapAnswer}</strong>
          </SectionHeading>
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.ownersHeading}>{COPY.owners}</SectionHeading>
          <PhotoCards portraits cards={owners} />
        </Section>

        <Section>
          <SectionHeading title={COPY.perksHeading} />
          <Steps numbered={false} steps={PERKS} />
        </Section>

        <Section tone="bg-terracotta-ink">
          <SectionHeading light title={COPY.closingHeading}>
            {COPY.closing}
            <strong className="block mt-4 font-bold">{COPY.closingAnswer}</strong>
            <span className="block mt-4">{COPY.signature}</span>
          </SectionHeading>
          <p className="text-center">
            <Link
              href="/membership/locals"
              className="inline-flex items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[16px] bg-cream-warm text-terracotta-ink hover:bg-white transition-colors"
            >
              {COPY.join}
            </Link>
          </p>
          <p className="text-center mt-5 font-body text-[16px] text-cream-warm">
            {COPY.ownerAsk}{" "}
            <Link href="/membership/businesses" className="underline underline-offset-4 hover:no-underline">
              {COPY.ownerLink}
            </Link>
          </p>
        </Section>
      </main>
      <Footer />
    </>
  );
}
