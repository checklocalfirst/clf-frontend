import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScriptLine, { ScriptText } from "@/components/ScriptLine";
import FeedStrip from "@/components/feed/FeedStrip";
import SearchBar from "@/components/SearchBar";
import SearchIdeas from "@/components/SearchIdeas";
import NeighborsCarousel from "@/components/NeighborsCarousel";
import StoredPhoto from "@/components/photos/StoredPhoto";
import { Section, SectionHeading, type PhotoStory } from "@/components/membership/sections";
import { getEnrichedBusinesses } from "@/lib/directory";
import { getFeed } from "@/lib/feed/posts";
import { FOLLOW_PHOTOS, INSTAGRAM_URL } from "@/lib/site";
import { cardPlace, ownLabel, placeLine, streetAddress } from "@/lib/listing/address";
import { openingSentences } from "@/lib/openingSentences";
import { liveSearchIdeas } from "@/lib/search/ideas";
import { satisfy } from "@/lib/scriptFont";

// The title and description are the site's own (app/layout.tsx).
export const metadata: Metadata = { alternates: { canonical: "/" } };

// Built from the same pieces as the About and membership pages, so they look like one set.
const COPY = {
  // People don't need to know a business's name: the box takes any item (Tessa, Dec 2026).
  searchPlaceholder: "Search for anything you need...",
  searchPlaceholderPhone: "Search for anything...",
  tagline: "Find out who has it here in Reno.",
  neighborsHeading: "Meet Your Neighbors",
  neighbors: "Your new favorite local business is right around the corner.",
  voteHeading: "Every Dollar Is a Vote",
  // Tessa's own wording (Jan 2027).
  vote: "Spend it with a neighbor and you're helping put dinner on their table. You're paying for their kid's piano lessons. A billionaire will never even notice that dollar.",
  voteAnswer: "Your neighbor will.",
  voteLink: "Read how it all started",
  featuredHeading: "Today's Featured Business",
  featuredLink: "Meet them",
  storiesHeading: "You're Voting for the Person Behind It",
  joinHeading: "Here's Where You Come In",
  // Picks up the three people above it and leads into the two boxes below: shopper or shop (Tessa, Jan 2027).
  join: "You've met the tea\u2011slinger, the hair masters and the lovebirds. A good neighborhood needs people who open the doors and people who walk through them.",
  joinAnswer: "Which one are you?",
  followHeading: "Follow the Community",
  handle: "@checklocalfirstreno",
};

// Each box is about these exact people, never a general type (Tessa, Jan 2027). Say only
// what their own listing says. The tea-slinger line is Tessa's.
const STORIES: readonly PhotoStory[] = [
  {
    heading: "The Lovable, Potty\u2011Mouthed\nTea\u2011Slinger",
    body: "Jamah creates blends of the highest quality, with names we can't repeat here. If laughter is the best medicine, this tea comes with a full dose.",
    photo: { src: "/owners/modestmix-jamah.jpg", alt: "Jamah, the owner of ModestMix Teas, smiling with a jar of iced tea in front of a brick wall", focus: "50% 20%" },
    business: { name: "ModestMix Teas", slug: "modestmix-teas" },
  },
  {
    heading: "The Big\u2011Hearted\nHair Masters",
    body: "Tres has been doing hair for more than 30 years. Every year, the whole Caliber team also gives free beauty services to people who've hit hard times.",
    photo: { src: "/home/stylist.jpg", alt: "Two stylists working on a client's curly hair at Caliber" },
    business: { name: "Caliber Hair & Makeup Studio", slug: "caliber-hair--makeup-studio" },
  },
  {
    heading: "The Radish\u2011Growing\nLovebirds",
    body: "Back when they were dating, Carlos and Crystal taught kids to garden, starting with radishes. Now they're making the jam for your morning toast.",
    photo: { src: "/membership/radish-hotel.jpg", alt: "The two owners of The Radish Hotel smiling behind their market table", focus: "50% 55%" },
    business: { name: "The Radish Hotel", slug: "the-radish-hotel" },
  },
];

const JOIN = [
  {
    heading: "Become a Member",
    body: "Invest in your community and get local discounts.\nLook around for free first.",
    link: "See memberships",
    href: "/membership/locals",
    panel: "bg-terracotta-ink",
    button: "text-terracotta-ink",
  },
  {
    heading: "List Your Business",
    body: "Your next regular is looking for exactly what you\u00a0do.\nLet's introduce you.",
    link: "Join as a business",
    href: "/membership/businesses",
    panel: "bg-forest",
    button: "text-forest",
  },
];

const LIGHT_BUTTON =
  "inline-flex w-fit items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[18px] bg-cream-warm hover:bg-white transition-colors";

/** Shown when no business is featured, or the featured one has no photo yet. */
const FEATURED_FALLBACK = {
  name: "The Nest",
  slug: "the-nest",
  photo: { url: "/the-nest.jpg", blur_data_url: null },
  category: "Home Decor & Furniture",
  place: "201 Keystone Avenue, Reno, NV",
  sentences: ["A vintage boutique right here in Reno."],
};

export const revalidate = 60;

/** Three tall photos side by side on a computer, so nobody's head or bread gets cut off. */
function StoryCards() {
  return (
    <div className="grid overflow-hidden rounded-[20px] lg:grid-cols-3">
      {STORIES.map(({ heading, body, photo, business }, i) => {
        const frame = "relative block overflow-hidden aspect-[4/5] bg-forest-dark";
        const image = (
          <Image src={photo.src} alt={photo.alt} fill sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw" className="object-cover" style={{ objectPosition: photo.focus }} />
        );
        return (
          <div key={heading} className={`grid md:grid-cols-2 lg:grid-cols-1 lg:grid-rows-[auto_1fr] text-cream-warm ${i % 2 === 1 ? "bg-terracotta-ink" : "bg-forest"}`}>
            {business ? (
              <Link href={`/businesses/${business.slug}`} className={`group ${frame}`}>
                {image}
                <span className="absolute bottom-3 left-3 rounded-full bg-forest-dark/85 px-3 py-1.5 font-body text-[16px] md:text-[17px] group-hover:underline">{business.name}</span>
              </Link>
            ) : (
              <div className={frame}>{image}</div>
            )}
            <div className="flex flex-col justify-center gap-4 p-7 md:p-8 lg:justify-start 2xl:p-10">
              <h3 className="whitespace-pre-line font-display font-bold text-balance text-[22px] xl:text-[24px] 2xl:text-[30px] leading-[1.2] tracking-[-0.5px]">{heading}</h3>
              <p className="font-body text-pretty text-[19px] xl:text-[20px] 2xl:text-[24px] leading-[1.6]">{body}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default async function HomePage() {
  // One API request: GET /businesses includes each business's main photo and categories.
  // If the API is down or cold-starting, render the page without listings rather than
  // failing the whole build or request; revalidate (above) fills them in within a minute.
  const businesses = await getEnrichedBusinesses().catch(() => []);

  // Empty while the Local Feed is off: the page then shows "Follow the community" instead.
  // eslint-disable-next-line react-hooks/purity -- a server component, rendered once per build
  const now = Date.now();
  const { posts: feedPosts } = await getFeed(now);

  const inCarousel = businesses.filter((b) => b.in_carousel);
  const neighbors = (inCarousel.length > 0 ? inCarousel : businesses.slice(0, 4)).map((b) => ({
    category: b.categoryNames[0] ?? "Local Business",
    name: b.name,
    place: cardPlace(b),
    photo: b.primary_photo,
    href: `/businesses/${b.slug}`,
    photosInReview: b.has_photos_in_review === true,
  }));

  // The featured business (at most one) is public, so it's in the list as well.
  const today = businesses.find((b) => b.is_featured);
  const featured = today?.primary_photo
    ? {
        name: today.name,
        slug: today.slug,
        photo: today.primary_photo,
        category: today.categoryNames[0] ?? "Local Business",
        // The API leaves a hidden street out, so those show their area instead.
        place: streetAddress({ ...today, zip: null }) || ownLabel(today) || placeLine(today),
        // Whole sentences: cutting off mid-listing left a lone "…" on its own line.
        sentences: openingSentences(today.description ?? "", 2),
      }
    : FEATURED_FALLBACK;

  return (
    <>
      <Header />
      <main>
        {/* Tessa wants the top kept this simple: the logo, a search box, one line (Dec 2026). */}
        <section className="relative flex min-h-[560px] md:min-h-[660px] flex-col items-center justify-center gap-7 md:gap-9 overflow-hidden px-5 md:px-10 py-12 text-center">
          {/* The page's largest paint. */}
          <Image src="/mainpage2.JPG" alt="" fill preload sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-forest-dark/50" />
          <h1 className="relative h-[203px] w-[288px] md:h-[282px] md:w-[400px]">
            <Image src="/clfheadlogo.png" alt="Check Local First" fill loading="eager" sizes="(min-width: 768px) 400px, 288px" className="object-contain" />
          </h1>
          <SearchBar placeholder={COPY.searchPlaceholder} shortPlaceholder={COPY.searchPlaceholderPhone} className="w-full max-w-[760px] [&_input]:text-[18px] md:[&_input]:text-[21px]" />
          <p className={`${satisfy.className} relative whitespace-nowrap text-[min(6.9vw,30px)] md:text-[46px] leading-[1.3] text-cream-warm`}><ScriptText>{COPY.tagline}</ScriptText></p>
        </section>

        <SearchIdeas ideas={liveSearchIdeas(businesses.map((b) => b.slug))} />

        {neighbors.length > 0 && (
          <NeighborsCarousel heading={COPY.neighborsHeading} intro={COPY.neighbors} businesses={neighbors} />
        )}

        <Section tone="bg-forest">
          <SectionHeading light title={COPY.voteHeading}>
            {COPY.vote}
            <ScriptLine>{COPY.voteAnswer}</ScriptLine>
            <Link href="/about" className="mt-4 inline-block underline underline-offset-4 hover:no-underline">
              {COPY.voteLink}
            </Link>
          </SectionHeading>
        </Section>

        {/* What the vote buys: pictures make the point, so the words above can stay short. */}
        <Section>
          <SectionHeading title={COPY.storiesHeading} />
          <StoryCards />
        </Section>

        <Section>
          <SectionHeading title={COPY.joinHeading}>
            {COPY.join}
            <ScriptLine>{COPY.joinAnswer}</ScriptLine>
          </SectionHeading>
          <div className="grid overflow-hidden rounded-[20px] md:grid-cols-2">
            {JOIN.map(({ heading, body, link, href, panel, button }) => (
              <div key={href} className={`flex flex-col items-center gap-4 p-7 text-center text-cream-warm md:p-8 lg:px-6 lg:py-12 ${panel}`}>
                <h3 className="font-display font-bold text-[22px] lg:text-[30px] leading-[1.2] tracking-[-0.5px]">{heading}</h3>
                <p className="font-body whitespace-pre-line text-balance text-[19px] lg:text-[22px] leading-[1.6]">{body}</p>
                <Link href={href} className={`mt-auto ${LIGHT_BUTTON} ${button}`}>
                  {link}
                </Link>
              </div>
            ))}
          </div>
        </Section>

        <Section>
          <SectionHeading title={COPY.featuredHeading} />
          <div className="grid overflow-hidden rounded-[20px] md:grid-cols-2">
            <Link href={`/businesses/${featured.slug}`} tabIndex={-1} aria-hidden="true" className="relative block aspect-square md:aspect-auto lg:aspect-square 2xl:aspect-[4/3] overflow-hidden bg-forest-dark">
              <StoredPhoto photo={featured.photo} alt="" sizes="(min-width: 768px) 50vw, 100vw" />
            </Link>
            <div className="flex flex-col justify-center gap-5 bg-terracotta-ink p-7 md:p-8 lg:p-12 text-cream-warm">
              <div className="flex flex-col gap-2">
                <h3 className="font-display font-bold text-balance text-[26px] lg:text-[34px] leading-[1.15] tracking-[-0.5px]">{featured.name}</h3>
                <p className="font-mono text-[17px] md:text-[18px]">{featured.category}</p>
                {featured.place && <p className="font-body font-bold text-[18px] lg:text-[20px]">{featured.place}</p>}
              </div>
              {featured.sentences.map((sentence) => (
                <p key={sentence} className="font-body text-[19px] lg:text-[22px] leading-[1.6]">{sentence}</p>
              ))}
              <Link href={`/businesses/${featured.slug}`} aria-label={`${COPY.featuredLink}: ${featured.name}`} className={`${LIGHT_BUTTON} text-terracotta-ink`}>
                {COPY.featuredLink}
              </Link>
            </div>
          </div>
        </Section>

        {feedPosts.length > 0 ? (
          <FeedStrip posts={feedPosts} now={now} />
        ) : (
        <Section>
          <SectionHeading title={COPY.followHeading}>
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4 hover:text-forest-dark">
              {COPY.handle}
            </a>
          </SectionHeading>
          {/* Pictures for pointer users; the handle above is the same link for everyone else. */}
          <div className="grid grid-cols-2 overflow-hidden rounded-[20px] md:grid-cols-4">
            {FOLLOW_PHOTOS.map(({ src, position }) => (
              <a key={src} href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true" className="relative aspect-square bg-warm-gray">
                <Image src={src} alt="" fill sizes="(min-width: 768px) 25vw, 50vw" className="object-cover" style={{ objectPosition: position }} />
              </a>
            ))}
          </div>
        </Section>
        )}
      </main>
      <Footer />
    </>
  );
}
