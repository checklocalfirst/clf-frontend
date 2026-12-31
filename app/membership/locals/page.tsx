import type { Metadata } from "next";
import Image from "next/image";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RoleAwareLink from "@/components/RoleAwareLink";
import {
  JumpToPlans,
  PhotoCards,
  PhotoStories,
  PlanCard,
  PLANS_ID,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  Section,
  SectionHeading,
  Steps,
  type PhotoCard,
  type PhotoStory,
} from "@/components/membership/sections";
import { getPublicDiscounts } from "@/lib/business-dashboard";
import { getPublicListing } from "@/lib/listing/public";
import { PREMIUM_PRICE_CENTS } from "@/lib/premium";

export const metadata: Metadata = {
  title: "Membership for Locals",
  description:
    "Search Reno's local businesses for free, or become a member for $10 a month and get discounts when you shop with them.",
  alternates: { canonical: "/membership/locals" },
};

// The offers are read from the listings, so an owner's change shows here within a minute.
export const revalidate = 60;

const PRICE = `$${PREMIUM_PRICE_CENTS / 100}`;

const COPY = {
  heading: "Think of a Place You Still Miss",
  intro: "The one that closed before you got to say goodbye.",
  jump: "See memberships",
  problemHeading: "It Didn't Close Because Nobody Loved It",
  problem: "We all meant to stop by, we got busy, and we figured it would always be there.",
  problemAnswer: "Let's not do that again.",
  offersHeading: "A Little Thank You for Showing Up",
  offers: "Local businesses give a little something extra to our members.",
  stepsHeading: "How It Works",
  whyHeading: "Some Things Can't Be Shipped",
  investHeading: `Where Your ${PRICE} Goes`,
  invest:
    "We're a small startup, and there's no billionaire behind us. There's you. You're helping us put on events, scavenger hunts and other excuses to get out and meet each other. The more of us there are, the bigger and better it gets.",
  investThanks: "And you'll get to say you were here from the start.",
  plansHeading: "Be the Reason They Stay Open",
  plans: "Start free and look around, or become a member and save when you shop.",
};

interface Offer {
  slug: string;
  /** Picked by eye so the six look good together. */
  photo: string;
  focus?: string;
  /**
   * Shorter wording that fits on one line on a computer. Used only while the listing still
   * says `from` word for word, so an owner's new offer always shows as written.
   */
  short?: { from: string; to: string };
}

const OFFERS: readonly Offer[] = [
  {
    slug: "caliber-hair--makeup-studio",
    photo: "/membership/offers/caliber.jpg",
    short: { from: "$25 off your first haircut or color", to: "$25 off first haircut or color" },
  },
  { slug: "temple-yoga-reno", photo: "/membership/offers/temple-yoga.jpg", focus: "50% 38%", short: { from: "$20 OFF CLASS PASS", to: "$20 off a class pass" } },
  {
    slug: "the-waste-less-shop",
    photo: "/membership/offers/waste-less.jpg",
    short: { from: "Free first refill with a Grab n Go", to: "Free first refill with Grab n Go" },
  },
  { slug: "little-lupine-bakery", photo: "/membership/offers/little-lupine.jpg", focus: "50% 55%", short: { from: "10% off", to: "10% off baked goods" } },
  {
    slug: "black-hole-body-piercing",
    photo: "/membership/offers/black-hole.jpg",
    short: { from: "Redeem $5 off a new piercing!", to: "$5 off a new piercing" },
  },
  { slug: "the-nest", photo: "/membership/offers/the-nest.jpg" },
];
/** Fewer than this looks like nobody is taking part, so the section is left out. */
const MIN_OFFERS = 3;

const STEPS = [
  { title: "Search for what you need", body: "A birthday gift, an oil change, a haircut. Type it in and see who does it near you. You might be surprised who's been here all along." },
  { title: "Pick your place", body: "Read about the owner, check the hours and save your favorites. By the time you walk in, it'll feel like you've already met." },
  { title: "Show your code", body: "Members tap to see the discount code on a listing, then use it when they buy. One $20 coupon pays for two months of membership." },
];

const REASONS: readonly PhotoStory[] = [
  {
    heading: "Someone Who Asks How You Are",
    body: "Your hairdresser heard about the breakup before your mom did. Nobody who drops a package at your door has ever asked how you're holding up.",
    photo: { src: "/mane-collective.jpg", alt: "A stylist laughing with a client in the chair at Mane Collective + Co", focus: "50% 45%" },
    business: { name: "Mane Collective + Co", slug: "mane-collective--co" },
  },
  {
    heading: "The Long Way Home",
    body: "You went out for tomatoes. You ran into your old neighbor and got to meet the new baby. It only took five extra minutes, and you smiled the whole way home.",
    photo: { src: "/people.JPG", alt: "Neighbors walking through a Reno market", focus: "50% 80%" },
  },
  {
    heading: "Things With a Past",
    body: "Somebody's grandmother read by that lamp. Somebody fell asleep on that couch with a baby on their chest. Take it home, and the next part of the story is yours.",
    photo: { src: "/membership/the-nest-inside.jpg", alt: "A blue vintage sofa, lamps and paintings inside The Nest" },
    business: { name: "The Nest", slug: "the-nest" },
  },
  {
    heading: "A Craft That Took Years",
    body: "Somebody spent years learning to do one thing really, really well. When you walk through their door, you're telling them it was worth it.",
    photo: { src: "/membership/honed-by-jones-sharpening.jpg", alt: "Hands sharpening a knife at Honed By Jones", focus: "50% 45%" },
    business: { name: "Honed By Jones", slug: "honed-by-jones" },
  },
];

// No business names on these: the heading above them is about places that have closed.
const HERO_PHOTOS = [
  { src: "/membership/hands-jar.jpg", alt: "Two hands holding out a jar of rosemary herb salt", focus: "50% 60%" },
  { src: "/membership/flowers-shopkeeper.jpg", alt: "A shopkeeper arranging a bouquet in a shop full of flowers", focus: "50% 50%" },
  { src: "/membership/hands-scones.jpg", alt: "Glaze being poured over fresh scones", focus: "50% 50%" },
];

const MEMBER_PERKS = [
  { title: "Member discounts", detail: "Use the offers local businesses give only to our members." },
  {
    title: "Make your money back",
    detail: `At places like Caliber and Temple Yoga, one visit more than covers your ${PRICE}. Imagine what you'll save when you shop local regularly.`,
  },
  { title: "More all the time", detail: "Every business that joins brings another discount with it." },
  { title: "A hand in what's next", detail: "You're helping build something Reno gets to keep." },
];
const FREE_PERKS = [
  { title: "Search everything", detail: "Look for a product, a service or a shop, and maybe make a new friend while you're at it." },
  { title: "Save your favorites", detail: "Keep a list of the places you love, and the ones you keep meaning to try." },
];

/** One card per business whose listing is public and has a running offer. */
async function currentOffers(): Promise<PhotoCard[]> {
  const cards = await Promise.all(
    OFFERS.map(async ({ slug, photo, focus, short }): Promise<PhotoCard | null> => {
      const [listing, discounts] = await Promise.all([
        getPublicListing(slug).catch(() => null),
        getPublicDiscounts(slug).catch(() => []),
      ]);
      const offer = discounts[0]?.description;
      if (!listing || !offer) return null;
      return { title: listing.name, detail: short?.from === offer.trim() ? short.to : offer, slug, photo, focus };
    })
  );
  return cards.filter((card) => card !== null);
}

export default async function LocalsMembershipPage() {
  const offers = await currentOffers();

  return (
    <>
      <Header />
      <main>
        <section className="bg-cream-warm px-5 md:px-10 pt-12 md:pt-20 pb-14 md:pb-24">
          <div className="mx-auto w-full max-w-[1120px] flex flex-col items-center gap-6 text-center">
            <h1 className="font-display font-bold text-[34px] md:text-[56px] leading-[1.1] tracking-[-1px] text-balance text-brown">{COPY.heading}</h1>
            <p className="font-body text-[20px] md:text-[24px] leading-[1.5] text-balance text-brown">{COPY.intro}</p>
            <JumpToPlans>{COPY.jump}</JumpToPlans>
            <div className="mt-6 md:mt-8 grid w-full grid-cols-3 overflow-hidden rounded-[20px]">
              {HERO_PHOTOS.map(({ src, alt, focus }) => (
                <div key={src} className="relative aspect-[2/3] md:aspect-[4/5] bg-warm-gray">
                  <Image src={src} alt={alt} fill preload sizes="(min-width: 1120px) 374px, 33vw" className="object-cover" style={{ objectPosition: focus }} />
                </div>
              ))}
            </div>
          </div>
        </section>

        <Section tone="bg-forest">
          <SectionHeading light title={COPY.problemHeading}>
            {COPY.problem}
            <strong className="block mt-4 font-bold">{COPY.problemAnswer}</strong>
          </SectionHeading>
        </Section>

        {offers.length >= MIN_OFFERS && (
          <Section tone="bg-cream-muted">
            <SectionHeading title={COPY.offersHeading}>{COPY.offers}</SectionHeading>
            <PhotoCards cards={offers} />
          </Section>
        )}

        <Section>
          <SectionHeading title={COPY.stepsHeading} />
          <Steps steps={STEPS} />
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.whyHeading} />
          <PhotoStories stories={REASONS} />
        </Section>

        <Section id={PLANS_ID}>
          <SectionHeading title={COPY.plansHeading}>{COPY.plans}</SectionHeading>
          <div className="grid md:grid-cols-2 gap-6 md:gap-8">
            <PlanCard featured name="Member" price={PRICE} pitch="Save when you shop local." perks={MEMBER_PERKS} footnote="And everything in the free account.">
              <RoleAwareLink cta="join-paid" className={PRIMARY_BUTTON}>
                Become a member
              </RoleAwareLink>
            </PlanCard>
            <PlanCard name="Free account" price="$0" pitch="Find your next favorite place." perks={FREE_PERKS}>
              <RoleAwareLink cta="sign-up" className={SECONDARY_BUTTON}>
                Create a free account
              </RoleAwareLink>
            </PlanCard>
          </div>
        </Section>

        <Section tone="bg-terracotta-ink">
          <SectionHeading light title={COPY.investHeading}>
            {COPY.invest}
            <strong className="block mt-4 font-bold">{COPY.investThanks}</strong>
          </SectionHeading>
        </Section>
      </main>
      <Footer />
    </>
  );
}
