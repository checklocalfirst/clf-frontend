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
  problem: "We all meant to stop by. We got busy, and we figured it would always be there.",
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

// Businesses with a good photo and an offer worth showing. Only the slugs live here: the
// photo and the offer come from each listing.
const OFFER_SLUGS = [
  "caliber-hair--makeup-studio",
  "temple-yoga-reno",
  "the-waste-less-shop",
  "little-lupine-bakery",
  "black-hole-body-piercing",
  "the-nest",
];
/**
 * Shorter wording so each offer fits on one line on a computer. Used only while the listing
 * still says `listing` word for word, so an owner's new offer always shows as written.
 */
const SHORT_OFFERS: Record<string, { listing: string; short: string }> = {
  "caliber-hair--makeup-studio": { listing: "$25 off your first haircut or color", short: "$25 off first haircut or color" },
  "temple-yoga-reno": { listing: "$20 OFF CLASS PASS", short: "$20 off a class pass" },
  "the-waste-less-shop": { listing: "Free first refill with a Grab n Go", short: "Free first refill with Grab n Go" },
  "little-lupine-bakery": { listing: "10% off", short: "10% off baked goods" },
  "black-hole-body-piercing": { listing: "Redeem $5 off a new piercing!", short: "$5 off a new piercing" },
};
/** Fewer than this looks like nobody is taking part, so the section is left out. */
const MIN_OFFERS = 3;

const STEPS = [
  { title: "Search for what you need", body: "A birthday gift, an oil change, a haircut. Type it in and see who does it near you. You might be surprised who's been here all along." },
  { title: "Pick your place", body: "Read about the owner, check the hours and save your favorites. You may find out you went to the same high school." },
  { title: "Show your code", body: "Members tap to see the discount code on a listing, then use it when they buy. Stay and say hi. That part's free." },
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
  { src: "/membership/hands-scones.jpg", alt: "Glaze being poured over fresh scones", focus: "50% 50%" },
  { src: "/membership/flowers-shopkeeper.jpg", alt: "A shopkeeper arranging a bouquet in a shop full of flowers", focus: "50% 50%" },
];

const MEMBER_PERKS = [
  { title: "Member discounts", detail: "Use the offers local businesses give only to our members." },
  { title: "More all the time", detail: "Every business that joins brings another discount with it." },
  { title: "A hand in what's next", detail: `Your ${PRICE} goes toward events, scavenger hunts and fun ways to meet each other.` },
];
const FREE_PERKS = [
  { title: "Search everything", detail: "Look for a product, a service or a shop." },
  { title: "Save your favorites", detail: "Keep a list of the places you want to go back to." },
];

/** One card per business whose listing is public and has a photo and a running offer. */
async function currentOffers(): Promise<PhotoCard[]> {
  const cards = await Promise.all(
    OFFER_SLUGS.map(async (slug): Promise<PhotoCard | null> => {
      const [listing, discounts] = await Promise.all([
        getPublicListing(slug).catch(() => null),
        getPublicDiscounts(slug).catch(() => []),
      ]);
      const photo = listing?.primary_photo;
      const offer = discounts[0]?.description;
      if (!listing || !photo || !offer) return null;
      const short = SHORT_OFFERS[slug];
      return { title: listing.name, detail: short?.listing === offer.trim() ? short.short : offer, slug, photo: photo.url, focus: `${photo.focal_x ?? 50}% ${photo.focal_y ?? 50}%` };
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
