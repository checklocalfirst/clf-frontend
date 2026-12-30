import type { Metadata } from "next";
import Image from "next/image";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import RoleAwareLink from "@/components/RoleAwareLink";
import {
  JumpToPlans,
  PhotoCards,
  PhotoRows,
  PlanCard,
  PLANS_ID,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  Section,
  SectionHeading,
  Steps,
  type PhotoCard,
  type PhotoRowItem,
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
  heading: "Find It in Reno Before You Buy It Online",
  intro: "Look up what you need, see who has it nearby, and get a discount when you shop with them.",
  jump: "See memberships",
  terms: `Searching is always free. Membership is ${PRICE} a month.`,
  offersHeading: "What Members Get Right Now",
  offers: "These are real offers from local businesses, and there are more on their listings.",
  stepsHeading: "How It Works",
  whyHeading: "Why It Matters",
  plansHeading: "Join Your Neighbors",
  plans: "Start free and look around, or become a member and start saving.",
};

// Businesses with a good photo and an offer worth showing. Only the slugs live here: the
// photo and the offer come from each listing.
const OFFER_SLUGS = [
  "caliber-hair--makeup-studio",
  "temple-yoga-reno",
  "the-waste-less-shop",
  "equality-automotive",
  "black-hole-body-piercing",
  "the-nest",
];
/** Fewer than this looks like nobody is taking part, so the section is left out. */
const MIN_OFFERS = 3;

const STEPS = [
  { title: "Search for what you need", body: "A birthday gift, an oil change, a haircut. Type it in and see who does it here." },
  { title: "Pick your place", body: "Read about the owner, check the hours and save your favorites." },
  { title: "Show your code", body: "Members tap to see the discount code on a listing, then use it when they buy." },
];

const REASONS: readonly PhotoRowItem[] = [
  {
    heading: "Keep Your Money Close to Home",
    body: "What you spend at a local shop pays someone's rent here, and their kid's soccer fees, and lunch at the place down the street. You're choosing the Reno you want to keep.",
    photo: { src: "/people.JPG", alt: "Neighbors walking through a Reno market", focus: "50% 80%" },
  },
  {
    heading: "Buy From People Who Care",
    body: "Behind every listing is someone who has spent years getting good at what they do. They'll remember your name, and they'll tell you which one to buy.",
    photo: { src: "/membership/honed-by-jones-sharpening.jpg", alt: "Hands sharpening a knife at Honed By Jones", focus: "50% 45%" },
    credit: { name: "Honed By Jones", slug: "honed-by-jones" },
  },
];

const MEMBER_PERKS = [
  { title: "Member discounts", detail: "Use the offers local businesses give only to our members." },
  { title: "New offers as we grow", detail: "Every business that joins can add its own." },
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
      return { title: listing.name, detail: offer, slug, photo: photo.url, focus: `${photo.focal_x ?? 50}% ${photo.focal_y ?? 50}%` };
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
        <section className="bg-cream-warm px-5 md:px-10 lg:px-16 pt-10 md:pt-16 pb-14 md:pb-20">
          <div className="mx-auto w-full max-w-[1120px] grid md:grid-cols-2 gap-10 md:gap-16 items-center">
            <div className="flex flex-col gap-6">
              <h1 className="font-display font-bold text-[34px] md:text-[50px] leading-[1.1] tracking-[-1px] text-brown">{COPY.heading}</h1>
              <p className="font-body text-[18px] md:text-[20px] leading-[1.6] text-brown">{COPY.intro}</p>
              <div className="flex flex-col sm:flex-row">
                <JumpToPlans>{COPY.jump}</JumpToPlans>
              </div>
              <p className="font-body text-[15px] text-forest-body">{COPY.terms}</p>
            </div>
            <div className="relative aspect-square rounded-[12px] overflow-hidden bg-warm-gray">
              <Image
                src="/basket.JPG"
                alt="A shopper carrying a basket of fresh vegetables"
                fill
                preload
                sizes="(min-width: 768px) 530px, 100vw"
                className="object-cover"
                style={{ objectPosition: "50% 35%" }}
              />
            </div>
          </div>
        </section>

        {offers.length >= MIN_OFFERS && (
          <Section tone="bg-cream-muted">
            <SectionHeading title={COPY.offersHeading}>{COPY.offers}</SectionHeading>
            <PhotoCards cards={offers} columns={3} />
          </Section>
        )}

        <Section>
          <SectionHeading title={COPY.stepsHeading} />
          <Steps steps={STEPS} />
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.whyHeading} />
          <PhotoRows rows={REASONS} />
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
      </main>
      <Footer />
    </>
  );
}
