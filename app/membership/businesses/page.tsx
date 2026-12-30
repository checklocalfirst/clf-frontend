import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import JoinNowLink from "@/components/JoinNowLink";
import {
  BoldList,
  JumpToPlans,
  PhotoCards,
  PhotoStories,
  PlanCard,
  PLANS_ID,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
  Section,
  SectionHeading,
  type PhotoCard,
  type PhotoStory,
} from "@/components/membership/sections";
import { SUPPORT_EMAIL } from "@/components/listing/SupportLink";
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

// The story, in the order an owner feels it: that's me, that's why, here's what changes,
// people I respect are in, the founder gets it, it won't eat my day, what does it cost.
const COPY = {
  heading: "Your Next Regular Doesn't Know You Exist Yet",
  intro: "Let's introduce you.",
  jump: "Choose your plan",
  problemHeading: "The Billionaires Will Be Fine Without This Sale",
  problem:
    "People buy from them because it's convenient. Nobody told them you're ten minutes away and a whole lot more interesting.",
  problemAnswer: "We will.",
  benefitsHeading: ["You've Poured Everything Into Your Business.", "People Should Know About It."],
  neighborsHeading: "You'd Be in Good Company",
  neighbors: "Some of Reno's favorite businesses, already on Check Local First.",
  founderHeading: "From One Shop Owner to Another",
  easyHeading: "Sign Up on Your Lunch Break",
  easy: "This was built by a business owner who knows how precious your time is.",
  plansHeading: "Choose Your Plan",
  plans: "Two simple plans. Cancel anytime.",
  questionsHeading: "Good Questions",
  visitHeading: "Rather Talk It Through in Person?",
  visit:
    "We're all about community and connection. Someone from our team can come sit down with you and walk you through the whole thing.",
  visitButton: "Set up a visit",
};

/** Asks for a visit by email until our own booking page exists: Picktime offers times nobody is free. */
const BOOK_A_VISIT_URL = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Can we meet in person?")}`;

const LISTING_ALT = "The Nest's listing on Check Local First, with its logo, address, buttons to call or visit the website, and a big photo of the shop";

// Headings all start with "Be" and stay on one line on a computer (30 characters at most).
const BENEFITS: readonly PhotoStory[] = [
  {
    heading: "Be Someone They Know by Name",
    body: "We used to know the butcher, the baker and the candlestick maker. Now we know the sound of the delivery truck. People miss you. They don't even know it, because they've forgotten what it's like to have real relationships with the people in their community.",
    photo: { src: "/membership/little-lupine-owners.jpg", alt: "The two women behind Little Lupine Bakery at their market table", focus: "50% 58%" },
    business: { name: "Little Lupine Bakery", slug: "little-lupine-bakery" },
  },
  {
    heading: "Be There When They Need You",
    body: "Right now, somebody in Reno is looking for exactly what you do. They can't choose you if you're buried on page 13, behind all the Amazon, Walmart and Temu listings. Let's fix that.",
    photo: { src: "/membership/sierra-water-gardens-shop.jpg", alt: "Plants and pots filling the shop at Sierra Water Gardens" },
    business: { name: "Sierra Water Gardens", slug: "sierra-water" },
  },
  {
    heading: "Be Their Plan for Saturday",
    body: "The best Saturdays don't come in a cardboard box. They start with \"let's go see that little shop\" and end with a fun new treasure, a great cup of coffee and an unexpected new friend.",
    photo: { src: "/membership/waste-less-shop-inside.jpg", alt: "Refill bottles and dried flowers on a long wood table at The Waste Less Shop", focus: "40% 50%" },
    business: { name: "The Waste Less Shop", slug: "the-waste-less-shop" },
  },
  {
    heading: "Be More Than a Shopping Cart",
    body: "Nobody ever hugged an online shopping cart. You stayed up late getting your product just right, and you put intention and love into it. Let people see the face and the story behind it.",
    photo: { src: "/membership/radish-hotel.jpg", alt: "The two owners of The Radish Hotel smiling behind their market table", focus: "50% 32%" },
    business: { name: "The Radish Hotel", slug: "the-radish-hotel" },
  },
];

// Tessa's pick (Dec 2026): the best-known businesses, each shown by a photo of its owner.
const NEIGHBORS: readonly PhotoCard[] = [
  { title: "Sierra Water Gardens", slug: "sierra-water", photo: "/membership/sierra-water-gardens.jpg", focus: "38% 50%" },
  { title: "Black Hole Body Piercing", slug: "black-hole-body-piercing", photo: "/membership/black-hole-body-piercing.jpg", focus: "50% 30%" },
  { title: "The Waste Less Shop", slug: "the-waste-less-shop", photo: "/membership/waste-less-shop.jpg" },
];

// Tessa's note for this page (Dec 30 2026), polished at Tessa's request. It's signed by
// Tessa, so show Tessa any new wording before it goes live.
const FOUNDER_WORDS = [
  "I started Check Local First because I kept watching my friends close their doors. These are amazing, hardworking small business owners, and big box stores and Amazon were taking everything they'd built. Their income, their life's work, the thing they were so passionate about, gone.",
  "I don't want to live in a world where our only option is cheap junk that falls apart in a month. So I did what small business owners do: I got creative. I dreamed up Check Local First and then I built it, in hopes that it would be the antidote to whatever a few billionaires are spoon-feeding us.",
  "Change starts with one person and ripples outward. That's how a movement begins. Join us.",
];

const EASY = [
  {
    title: "It doesn't have to be polished",
    body: "Give us the basics in your own words. We can do that part for you.",
  },
  {
    title: "You can be live within a day",
    body: "Send it in, we'll look it over, and Reno can start finding you.",
  },
  {
    title: "Want a hand? We'll come to you",
    body: "Ask us about sending someone from our team to take photos and get your listing looking its best.",
  },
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
    a: "You still belong here. We list home-based, mobile, online, appointment-only and market businesses too. Your listing can link to the local shops that carry your products, and tell people where to find your next pop-up.",
  },
  {
    q: "What do I need to get started?",
    a: "Just the basics: what you do, when you're open, a little of your story and a handful of good photos. Write it the way you'd say it to a customer, and we can polish it for you.",
  },
  {
    q: "When do I pay?",
    a: "The day your listing goes live, then once a month. You add your card at sign-up, and nothing is charged before that day.",
  },
  {
    q: "What if I change my mind?",
    a: "Any time, right from your dashboard. Move up to Premium whenever you like, or switch to Basic starting with your next bill. If you cancel, your listing stays up through the time you've already paid for, then it comes down and we stop charging you.",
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
        {/* The hook, the way straight to the plans, and what they'd be getting */}
        <section className="bg-cream-warm px-5 md:px-10 pt-12 md:pt-20 pb-14 md:pb-24">
          <div className="mx-auto w-full max-w-[1000px] flex flex-col items-center gap-6 text-center">
            <h1 className="font-display font-bold text-[34px] md:text-[56px] leading-[1.1] tracking-[-1px] text-balance text-brown">{COPY.heading}</h1>
            <p className="font-body text-[20px] md:text-[24px] leading-[1.5] text-brown">{COPY.intro}</p>
            <JumpToPlans>{COPY.jump}</JumpToPlans>
            <ListingPreview />
          </div>
        </section>

        <Section tone="bg-forest">
          <SectionHeading light title={COPY.problemHeading}>
            {COPY.problem}
            <strong className="block mt-4 font-bold">{COPY.problemAnswer}</strong>
          </SectionHeading>
        </Section>

        <Section>
          <SectionHeading title={COPY.benefitsHeading} />
          <PhotoStories stories={BENEFITS} />
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.neighborsHeading}>{COPY.neighbors}</SectionHeading>
          <PhotoCards portraits cards={neighbors} />
        </Section>

        <Section>
          <div className="grid md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-8 md:gap-14">
            <div className="relative aspect-square md:aspect-auto rounded-[12px] overflow-hidden">
              <Image
                src="/thenest.jpg"
                alt="Tessa Miller waving in front of The Nest"
                fill
                sizes="(min-width: 768px) 420px, 100vw"
                className="object-cover"
                style={{ objectPosition: "50% 45%" }}
              />
            </div>
            <div className="flex flex-col gap-5 md:py-4">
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
          <SectionHeading title={COPY.easyHeading}>{COPY.easy}</SectionHeading>
          <BoldList items={EASY} />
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

        <Section>
          <SectionHeading title={COPY.visitHeading}>{COPY.visit}</SectionHeading>
          <p className="mt-8 text-center">
            <a href={BOOK_A_VISIT_URL} className={PRIMARY_BUTTON}>
              {COPY.visitButton}
            </a>
          </p>
        </Section>
      </main>
      <Footer />
    </>
  );
}

/** A real listing (The Nest's) as it looks on a computer and a phone; just the phone on phones. */
function ListingPreview() {
  return (
    <div className="relative w-full mt-6 md:mt-8">
      <div className="hidden md:block mx-6 mb-10 rounded-[14px] overflow-hidden border border-warm-gray shadow-[0_20px_50px_rgba(37,48,34,0.18)]">
        <div aria-hidden="true" className="flex gap-2 bg-warm-gray px-4 py-3">
          <span className="size-[10px] rounded-full bg-cream-warm" />
          <span className="size-[10px] rounded-full bg-cream-warm" />
          <span className="size-[10px] rounded-full bg-cream-warm" />
        </div>
        <Image src="/membership/listing-desktop.jpg" alt={LISTING_ALT} width={1920} height={1448} preload sizes="(min-width: 1080px) 950px, 90vw" className="block w-full h-auto" />
      </div>
      <div className="mx-auto w-[250px] md:absolute md:right-0 md:bottom-0 md:w-[210px] rounded-[28px] border-[7px] border-forest-dark bg-forest-dark overflow-hidden shadow-[0_16px_36px_rgba(37,48,34,0.3)]">
        <Image src="/membership/listing-phone.jpg" alt="The same listing on a phone" width={780} height={1600} sizes="250px" className="block w-full h-auto rounded-[20px]" />
      </div>
    </div>
  );
}
