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
  heading: "Your New Favorite Place Is Around the Corner",
  intro: "You just haven't met it yet.",
  jump: "See memberships",
  problemHeading: "The Billionaires Have Enough of Your Money",
  problem: "Buying from them is convenient. They made sure they're the first thing you see. We'd rather show you who's ten minutes away.",
  offersHeading: "What Members Get Right Now",
  offers: "Real offers from real Reno businesses, with more on their listings.",
  stepsHeading: "How It Works",
  whyHeading: ["This Is Our Community.", "Let's Keep It That Way."],
  plansHeading: "Join Your Neighbors",
  plans: "Start free and look around, or become a member and start saving.",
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
/** Fewer than this looks like nobody is taking part, so the section is left out. */
const MIN_OFFERS = 3;

const STEPS = [
  { title: "Search for what you need", body: "A birthday gift, an oil change, a haircut. Type it in and see who does it here." },
  { title: "Pick your place", body: "Read about the owner, check the hours and save your favorites." },
  { title: "Show your code", body: "Members tap to see the discount code on a listing, then use it when they buy." },
];

const REASONS: readonly PhotoStory[] = [
  {
    heading: "Meet the Person Behind It",
    body: "When was the last time you met the person who made something you love? They're here, they're proud of it, and they'll probably remember your name.",
    photo: { src: "/mane-collective.jpg", alt: "A stylist laughing with a client in the chair at Mane Collective + Co", focus: "50% 45%" },
    business: { name: "Mane Collective + Co", slug: "mane-collective--co" },
  },
  {
    heading: "Keep Your Money Close to Home",
    body: "What you spend at a local shop pays someone's rent here, and their kid's soccer fees, and lunch at the place down the street. You're choosing the Reno you want to keep.",
    photo: { src: "/people.JPG", alt: "Neighbors walking through a Reno market", focus: "50% 80%" },
  },
  {
    heading: "Find Something With a Story",
    body: "The good stuff doesn't come in a cardboard box. It's the lamp somebody's grandmother loved, and the chair you didn't know you were looking for.",
    photo: { src: "/about-nest-inside.jpg", alt: "A blue vintage sofa, lamps and paintings inside The Nest" },
    business: { name: "The Nest", slug: "the-nest" },
  },
  {
    heading: "Buy From People Who Care",
    body: "Behind every listing is someone who stayed up late getting it just right. They know their work inside and out, and they'll help you pick the right one.",
    photo: { src: "/membership/honed-by-jones-sharpening.jpg", alt: "Hands sharpening a knife at Honed By Jones", focus: "50% 45%" },
    business: { name: "Honed By Jones", slug: "honed-by-jones" },
  },
];

const HERO_PHOTOS = [
  { src: "/renomarket.JPG", alt: "Shoppers walking past the tents at a Reno market", focus: "50% 70%" },
  { src: "/basket.JPG", alt: "A shopper carrying a basket of fresh vegetables", focus: "50% 35%" },
  { src: "/community.JPG", alt: "Friends and families on picnic blankets under the trees", focus: "50% 80%" },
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
        <section className="bg-cream-warm px-5 md:px-10 pt-12 md:pt-20 pb-14 md:pb-24">
          <div className="mx-auto w-full max-w-[1120px] flex flex-col items-center gap-6 text-center">
            <h1 className="max-w-[1000px] font-display font-bold text-[34px] md:text-[56px] leading-[1.1] tracking-[-1px] text-balance text-brown">{COPY.heading}</h1>
            <p className="font-body text-[20px] md:text-[24px] leading-[1.5] text-brown">{COPY.intro}</p>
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
      </main>
      <Footer />
    </>
  );
}
