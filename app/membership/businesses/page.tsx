import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import JoinNowLink from "@/components/JoinNowLink";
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
import { formatCents, PLANS } from "@/lib/billing/plans";
import { getBusinesses } from "@/lib/directory";

export const metadata: Metadata = {
  title: "Business Membership",
  description:
    "Help Reno shoppers find your business. See what a Check Local First listing looks like, what's in the Basic and Premium plans, and sign up.",
  alternates: { canonical: "/membership/businesses" },
};

// The neighbors section leaves out a business once its listing is gone (see currentNeighbors).
export const revalidate = 60;

// The story, in the order an owner asks the questions: what is this, is it for me, what do
// I get, who's behind it, who else is in, how do I start, what does it cost.
const COPY = {
  heading: "Someone in Reno Is Looking for What You Sell",
  intro:
    "Check Local First helps them find it here before they order it online. Your listing shows what you sell, who you are and how to find you.",
  jump: "Choose your plan",
  seeListing: "See a real listing",
  terms: `From ${formatCents(PLANS.basic.monthlyCents)} a month. You won't pay until your listing is live.`,
  problemHeading: "They'd Rather Buy It From a Neighbor",
  problem:
    "They just don't know you have it. So they type it into a big website, and it shows up on the porch two days later. We're giving people in Reno somewhere else to look first.",
  whatYouGet: "What Your Listing Does for You",
  neighborsHeading: "You'd Be in Good Company",
  neighbors: "Some of the people already on Check Local First. Take a look at their listings.",
  founderHeading: "From One Shop Owner to Another",
  stepsHeading: "How It Works",
  plansHeading: "Choose Your Plan",
  plans: "You'll add a card when you sign up, but you won't be charged until your listing is live.",
  questionsHeading: "Good Questions",
};

const LISTING_ALT = "The Nest's listing on Check Local First, with its logo, address, member discount, buttons to call or visit the website, and a big photo of the shop";

const BENEFITS: readonly PhotoRowItem[] = [
  {
    heading: "Get Found for What You Sell",
    body: "Most people don't know the name of the shop they need. They know they need a lampshade, a sourdough loaf or a good mechanic. We add search words for the things you sell and do, so they find you by looking for that.",
    photo: { src: "/membership/waste-less-shop.jpg", alt: "Shelves and a long table of refillable goods at The Waste Less Shop", focus: "40% 50%" },
    credit: { name: "The Waste Less Shop", slug: "the-waste-less-shop" },
  },
  {
    heading: "Let People Meet You",
    body: "People like knowing who they're buying from. Your listing has room for your photo and your story, so you're already a familiar face when someone walks in.",
    photo: { src: "/membership/radish-hotel.jpg", alt: "The two owners of The Radish Hotel smiling behind their market table", focus: "50% 40%" },
    credit: { name: "The Radish Hotel", slug: "the-radish-hotel" },
  },
  {
    heading: "Give Them a Reason to Come In",
    body: "Offer our members a discount you choose. It gives them a reason to visit now instead of someday, and your dashboard shows how many people looked at your listing.",
    photo: { src: "/breadcompany.JPG", alt: "A baker at a market stand holding a wooden crate of fresh bread", focus: "50% 45%" },
  },
];

const NEIGHBORS: readonly PhotoCard[] = [
  { title: "Little Lupine Bakery", slug: "little-lupine-bakery", photo: "/membership/little-lupine-bakery.jpg", focus: "50% 70%" },
  { title: "Black Hole Body Piercing", slug: "black-hole-body-piercing", photo: "/membership/black-hole-body-piercing.jpg", focus: "50% 30%" },
  { title: "Temple Yoga Reno", slug: "temple-yoga-reno", photo: "/membership/temple-yoga-reno.jpg", focus: "50% 80%" },
  { title: "Immortal House of Skin", slug: "immortal-house-of-skin", photo: "/membership/immortal-house-of-skin.jpg", focus: "50% 60%" },
];

// Tessa's own words, from her story on /about: keep them exactly as written.
const FOUNDER_WORDS = [
  "I keep seeing my fellow business owner friends go out of business, and things are getting tougher and tougher in my business.",
  "I believe so strongly in this, and I am not the type to go down without a fight. Supporting small businesses and my local community isn't just a schtick for me. It's a way of life.",
];

const STEPS = [
  { title: "Tell us about your business", body: "Your hours, some photos, and a few sentences about what you do and who you are." },
  { title: "We look it over", body: "A real person on our team checks every listing before it goes up." },
  { title: "You go live", body: "People can find you, and that's the day your plan starts." },
];

// The same perks, in the same words, as signup's plan step.
const PREMIUM_PERKS = [
  { title: "Higher up in search", detail: "You show up higher when people search and browse." },
  { title: "A spot on our home page", detail: "Premium businesses take turns there, where visitors look first." },
  { title: "Instagram", detail: "We share your posts on our stories, plus a business spotlight on our feed." },
  { title: "Your story timeline", detail: "Show how you started and how you've grown, with photos." },
  { title: "Discounts for you, too", detail: "Use the offers other local businesses give our members. Shoppers pay $10 a month for this." },
];
const BASIC_PERKS = [
  { title: "Your own page", detail: "Your story, photos, hours and links, all in one place." },
  { title: "Found by locals", detail: "People find you by searching for what you sell or do." },
  { title: "Meet the Owner", detail: "A photo and a short story, so people know who they're supporting." },
  { title: "Your own discount", detail: "Give people a reason to come in. You choose the offer." },
  { title: "See what's working", detail: "Your dashboard shows how people use your listing." },
];

const QUESTIONS = [
  {
    q: "What if I don't have a storefront?",
    a: "You still belong here. We list home-based, mobile, online, appointment-only and market businesses too, and you choose whether your address shows.",
  },
  {
    q: "What do I need to get started?",
    a: "Your hours, a few good photos, and a couple of sentences about you and your business.",
  },
  {
    q: "When do I pay?",
    a: "The day your listing goes live, then once a month. You add your card at sign-up, and nothing is charged before that day.",
  },
  {
    q: "Can I change my mind?",
    a: "Yes. You can upgrade to Premium or cancel any time from your dashboard.",
  },
];

/**
 * NEIGHBORS whose listing is still public. When the API can't say (it's down, or it's the
 * test API, which has none of them), all of them.
 */
async function currentNeighbors(): Promise<readonly PhotoCard[]> {
  const live = new Set((await getBusinesses().catch(() => [])).map((b) => b.slug));
  const current = NEIGHBORS.filter((n) => live.has(n.slug));
  return current.length > 0 ? current : NEIGHBORS;
}

export default async function BusinessMembershipPage() {
  const neighbors = await currentNeighbors();

  return (
    <>
      <Header />
      <main>
        {/* What it is, what it looks like, and the way straight to the plans */}
        <section className="bg-cream-warm px-5 md:px-10 lg:px-16 pt-10 md:pt-16 pb-14 md:pb-24">
          <div className="mx-auto w-full max-w-[1240px] grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-10 lg:gap-14 items-center">
            <div className="flex flex-col gap-6">
              <h1 className="font-display font-bold text-[34px] md:text-[50px] leading-[1.1] tracking-[-1px] text-brown">{COPY.heading}</h1>
              <p className="font-body text-[18px] md:text-[20px] leading-[1.6] text-brown">{COPY.intro}</p>
              <div className="flex flex-col sm:flex-row gap-3">
                <JumpToPlans>{COPY.jump}</JumpToPlans>
                <Link href="/businesses/the-nest" className={SECONDARY_BUTTON}>
                  {COPY.seeListing}
                </Link>
              </div>
              <p className="font-body text-[15px] text-forest-body">{COPY.terms}</p>
            </div>
            <ListingPreview />
          </div>
        </section>

        <Section tone="bg-forest">
          <div className="grid md:grid-cols-2 gap-4 md:gap-16 items-center">
            <h2 className="font-display font-bold text-[28px] md:text-[40px] leading-[1.15] tracking-[-0.5px] text-cream-warm">{COPY.problemHeading}</h2>
            <p className="font-body text-[17px] md:text-[20px] leading-[1.65] text-cream-text">{COPY.problem}</p>
          </div>
        </Section>

        <Section>
          <SectionHeading title={COPY.whatYouGet} />
          <PhotoRows rows={BENEFITS} />
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.neighborsHeading}>{COPY.neighbors}</SectionHeading>
          <PhotoCards cards={neighbors} columns={4} />
        </Section>

        <Section>
          <div className="grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-8 md:gap-16 items-center">
            <div className="relative aspect-square rounded-[12px] overflow-hidden">
              <Image
                src="/thenest.jpg"
                alt="Tessa Miller waving in front of The Nest"
                fill
                sizes="(min-width: 768px) 420px, 100vw"
                className="object-cover"
                style={{ objectPosition: "50% 45%" }}
              />
            </div>
            <div className="flex flex-col gap-5">
              <h2 className="font-display font-bold text-[28px] md:text-[36px] leading-[1.15] tracking-[-0.5px] text-brown">{COPY.founderHeading}</h2>
              <blockquote className="flex flex-col gap-4 font-body text-[17px] md:text-[19px] leading-[1.65] text-brown">
                {FOUNDER_WORDS.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </blockquote>
              <p className="font-body text-[16px] text-brown">
                <strong className="font-bold">Tessa Miller</strong>, founder of Check Local First and owner of The Nest.{" "}
                <Link href="/about" className="underline hover:text-forest-dark">
                  Read Tessa&apos;s story
                </Link>
              </p>
            </div>
          </div>
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.stepsHeading} />
          <Steps steps={STEPS} />
        </Section>

        {/* Premium first, as in signup */}
        <Section id={PLANS_ID}>
          <SectionHeading title={COPY.plansHeading}>{COPY.plans}</SectionHeading>
          <div className="grid md:grid-cols-2 gap-6 md:gap-8">
            <PlanCard
              featured
              name={PLANS.premium.name}
              price={formatCents(PLANS.premium.monthlyCents)}
              pitch="We help you get seen."
              perks={PREMIUM_PERKS}
              footnote="And everything in Basic."
            >
              <JoinNowLink audience="business" plan="premium" className={PRIMARY_BUTTON}>
                Sign up for Premium
              </JoinNowLink>
            </PlanCard>
            <PlanCard
              name={PLANS.basic.name}
              price={formatCents(PLANS.basic.monthlyCents)}
              pitch="A full listing people can find."
              perks={BASIC_PERKS}
            >
              <JoinNowLink audience="business" plan="basic" className={SECONDARY_BUTTON}>
                Sign up for Basic
              </JoinNowLink>
            </PlanCard>
          </div>
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.questionsHeading} />
          <dl className="grid md:grid-cols-2 gap-x-16 gap-y-8">
            {QUESTIONS.map(({ q, a }) => (
              <div key={q} className="flex flex-col gap-2">
                <dt className="font-display font-bold text-[18px] md:text-[20px] text-brown">{q}</dt>
                <dd className="font-body text-[16px] md:text-[17px] leading-[1.6] text-brown">{a}</dd>
              </div>
            ))}
          </dl>
        </Section>
      </main>
      <Footer />
    </>
  );
}

/** A real listing (The Nest's) as it looks on a computer and a phone; just the phone on phones. */
function ListingPreview() {
  return (
    <div className="relative">
      <div className="hidden md:block mr-6 mb-10 rounded-[14px] overflow-hidden border border-warm-gray shadow-[0_20px_50px_rgba(37,48,34,0.18)]">
        <div aria-hidden="true" className="flex gap-2 bg-warm-gray px-4 py-3">
          <span className="size-[10px] rounded-full bg-cream-warm" />
          <span className="size-[10px] rounded-full bg-cream-warm" />
          <span className="size-[10px] rounded-full bg-cream-warm" />
        </div>
        <Image src="/membership/listing-desktop.jpg" alt={LISTING_ALT} width={1600} height={1206} preload sizes="(min-width: 1024px) 620px, 90vw" className="block w-full h-auto" />
      </div>
      <div className="mx-auto w-[250px] md:absolute md:right-0 md:bottom-0 md:w-[170px] rounded-[28px] border-[7px] border-forest-dark bg-forest-dark overflow-hidden shadow-[0_16px_36px_rgba(37,48,34,0.3)]">
        <Image src="/membership/listing-phone.jpg" alt="The same listing on a phone" width={780} height={1600} sizes="250px" className="block w-full h-auto rounded-[20px]" />
      </div>
    </div>
  );
}
