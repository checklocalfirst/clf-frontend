import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScriptLine from "@/components/ScriptLine";
import {
  PageTop,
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
  // \u00a0 keeps words together, so phones break these lines between thoughts.
  ask: "You\u00a0really\u00a0should\u00a0though. But I get it. It's\u00a0hard.",
  askTurn: "Hard things get easier when you change one small habit at a time.",
  askAnswer: "So start with this\u00a0one: Check\u00a0Local\u00a0First.",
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
    photo: { src: "/about-neighbors-in-the-park.jpg", alt: "Neighbors talking and laughing together on picnic blankets at a market in the park", focus: "50% 0%" },
  },
  {
    heading: "I Never Got on That Bandwagon",
    body: "I don't have an Amazon account and I've been in big box stores maybe a handful of times in the last decade — only in emergencies. My rule of thumb: if I can't find it locally, I probably don't really need it.",
    photo: { src: "/thenest.jpg", alt: "Tessa Miller waving under The Nest's sign", focus: "50% 42%", tall: true },
    business: THE_NEST,
  },
  {
    heading: "Convenience Is Hard to Quit",
    body: "I can see how it would be easy to get addicted to it. So I made the Reno Nice List to make shopping local for the holidays easier. People loved it. It made me realize that many of us want to support our neighborhoods instead of billionaires. We've just forgotten how to do it.",
    photo: { src: "/basket.JPG", alt: "A shopper carrying a basket of fresh vegetables", focus: "50% 34%", tall: true },
  },
  {
    heading: "Then Came the Texts",
    body: "After that, my friends started asking me where to get all sorts of random things. The toilet brush. Non-toxic hand soap. It got me thinking: if you could easily search for what you need and know exactly where to go, you'd be more likely to shop small and local.",
    photo: { src: "/about-waste-less-refill-bar.jpg", alt: "Filling a bottle at the refill bar inside The Waste Less Shop" },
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
  { title: "Bridget Giroux Design", slug: "bridget-giroux-design", photo: "/owners/bridget-giroux.jpg", focus: "50% 70%" },
  { title: "Skin Studio by Tessa", slug: "skin-by-tessa-", photo: "/owners/skin-by-tessa.jpg", focus: "50% 30%" },
  { title: "Temple Yoga Reno", slug: "temple-yoga-reno", photo: "/owners/temple-yoga-mel.jpg", focus: "50% 75%" },
];

// Tessa doesn't want this to feel like asking for anything: it's why you'd want to.
const PERKS = [
  { title: "You'll Have It Today", body: "No tracking number. No waiting around for a truck. You walk out with it in your hand." },
  { title: "You'll Make a Friend", body: "The first time, you're a customer. A few visits in, they're asking how your dog is doing." },
  { title: "You'll Feel Good About It", body: "Your money went to somebody you've met in the town you both live in." },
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
        <PageTop title={COPY.heading} intro={COPY.intro}>
          <p className="-mt-4 font-body text-brown">
            <ScriptLine>
              Fun fact: you can get a toilet brush at{" "}
              <Link href="/businesses/the-waste-less-shop" className="underline decoration-1 underline-offset-[6px] hover:text-forest-dark">
                The Waste Less Shop
              </Link>
              .
            </ScriptLine>
          </p>
          <Link href="/search" className={PRIMARY_BUTTON}>
            {COPY.search}
          </Link>
        </PageTop>

        <Section tone="bg-forest">
          <SectionHeading light title={COPY.askHeading}>
            {COPY.ask} <span className="block">{COPY.askTurn}</span>
            <ScriptLine>{COPY.askAnswer}</ScriptLine>
          </SectionHeading>
        </Section>

        {/* Title, green band, photo, story: the same order the membership pages open in. */}
        <Section>
          <div className="relative mb-14 md:mb-20 w-full aspect-square md:aspect-[2/1] overflow-hidden rounded-[20px] bg-warm-gray">
            <Image
              src="/vintagephone.avif"
              alt="Tessa Miller on a vintage sofa, talking on a yellow corded phone"
              fill
              sizes="100vw"
              className="object-cover"
              style={{ objectPosition: "56% 80%" }}
            />
          </div>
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

        <Section>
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
            <ScriptLine>{COPY.signature}</ScriptLine>
          </SectionHeading>
          <p className="text-center">
            <Link
              href="/membership/locals"
              className="inline-flex items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[18px] bg-cream-warm text-terracotta-ink hover:bg-white transition-colors"
            >
              {COPY.join}
            </Link>
          </p>
          <p className="text-center mt-5 font-body text-[18px] text-cream-warm">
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
