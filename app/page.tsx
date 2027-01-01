import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ScriptLine from "@/components/ScriptLine";
import SearchBar from "@/components/SearchBar";
import SearchIdeas from "@/components/SearchIdeas";
import NeighborsCarousel from "@/components/NeighborsCarousel";
import StoredPhoto from "@/components/photos/StoredPhoto";
import TextWithBreaks from "@/components/TextWithBreaks";
import { PhotoStories, Section, SectionHeading, type PhotoStory } from "@/components/membership/sections";
import { getEnrichedBusinesses } from "@/lib/directory";
import { FOLLOW_PHOTOS, INSTAGRAM_URL } from "@/lib/site";
import { placeLine } from "@/lib/listing/address";
import { liveSearchIdeas } from "@/lib/search/ideas";
import { ibmPlexSans } from "@/lib/plexSans";
import { satisfy } from "@/lib/scriptFont";
import "./plain-type.css";

// Built from the same pieces as the About and membership pages, so they look like one set.
const COPY = {
  // People don't need to know a business's name: the box takes any item (Tessa, Dec 2026).
  searchPlaceholder: "Search for anything you need...",
  searchPlaceholderPhone: "Search for anything...",
  tagline: "Find out who has it here in Reno.",
  neighborsHeading: "Meet Your Neighbors",
  neighbors: "Reno's local businesses, in a new mix every time you visit.",
  voteHeading: "Every Dollar Is a Vote",
  vote: "Spend it with a neighbor and you've voted for the bakery on the corner, the friend who finally opened that shop and the person who remembers your name.",
  voteAnswer: "That's the town we want to live in.",
  voteLink: "Read how it all started",
  featuredHeading: "Today's Featured Business",
  featuredLink: "Meet them",
  storiesHeading: "You're Voting for the Person Behind It",
  joinHeading: "Two Ways to Be Part of It",
  followHeading: "Follow the Community",
  handle: "@checklocalfirstreno",
};

// The baker is Kayla of Beloved's Bread, a real person: say only what's true of their bakery.
const STORIES: readonly PhotoStory[] = [
  {
    heading: "The Baker Who Made the Bread",
    body: "They were up before the sun baking with the highest quality flour they can find, because they care what you feed your family. You get talking about how a croissant is made, and now you're going home with one of those too.",
    photo: { src: "/home/baker.jpg", alt: "A baker smiling behind a wooden crate of fresh loaves", focus: "50% 38%" },
  },
  {
    heading: "The Stylist Who Gets Your Hair",
    body: "Before they pick up the scissors, they take the time to find out how you wear it, what you love and what you've been too nervous to try. No haircut horror stories here, just a whole lot of good hair days.",
    photo: { src: "/membership/offers/caliber.jpg", alt: "A stylist braiding a client's long hair at Caliber", focus: "40% 50%" },
    business: { name: "Caliber Hair & Makeup Studio", slug: "caliber-hair--makeup-studio" },
  },
  {
    heading: "The Neighbor You'll See at the Park",
    body: "On Tuesday you stopped by their coffee shop and they explained to you why they roast their beans in such small batches. On Sunday they're two blankets over at the farmers market, waving.",
    photo: { src: "/home/park.jpg", alt: "Neighbors with a baby and a dog on picnic blankets at the farmers market in a Reno park" },
  },
];

const JOIN = [
  {
    heading: "Shop Here",
    body: "Local businesses give our members a little something extra. Start free and look around.",
    link: "See memberships",
    href: "/membership/locals",
    panel: "bg-forest",
    button: "text-forest",
  },
  {
    heading: "Own a Business Here",
    body: "Your next regular is looking for exactly what you do. Let's introduce you.",
    link: "Join as a business",
    href: "/membership/businesses",
    panel: "bg-terracotta-ink",
    button: "text-terracotta-ink",
  },
];

const LIGHT_BUTTON =
  "inline-flex w-fit items-center justify-center rounded-full px-8 py-4 font-body font-bold text-[16px] bg-cream-warm hover:bg-white transition-colors";

/** Shown when no business is featured, or the featured one has no photo yet. */
const FEATURED_FALLBACK = {
  name: "The Nest",
  slug: "the-nest",
  photo: { url: "/the-nest.jpg", blur_data_url: null },
  category: "Home Decor & Furniture",
  description: "A vintage boutique right here in Reno.",
};

export const revalidate = 60;

export default async function HomePage() {
  // One API request: GET /businesses includes each business's main photo and categories.
  // If the API is down or cold-starting, render the page without listings rather than
  // failing the whole build or request; revalidate (above) fills them in within a minute.
  const businesses = await getEnrichedBusinesses().catch(() => []);

  const inCarousel = businesses.filter((b) => b.in_carousel);
  const neighbors = (inCarousel.length > 0 ? inCarousel : businesses.slice(0, 4)).map((b) => ({
    category: b.categoryNames[0] ?? "Local Business",
    name: b.name,
    place: b.address_label?.trim() || placeLine(b),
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
        // The opening paragraph: cutting off mid-listing left a lone "…" on its own line.
        description: today.description?.trim().split(/\n\s*\n/)[0],
      }
    : FEATURED_FALLBACK;

  return (
    <>
      <Header />
      <main className={`plain-type ${ibmPlexSans.variable}`}>
        {/* Tessa wants the top kept this simple: the logo, a search box, one line (Dec 2026). */}
        <section className="relative flex min-h-[560px] md:min-h-[660px] flex-col items-center justify-center gap-7 md:gap-9 overflow-hidden px-5 md:px-10 py-12 text-center">
          {/* The page's largest paint. */}
          <Image src="/mainpage2.JPG" alt="" fill preload sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-forest-dark/50" />
          <h1 className="relative h-[203px] w-[288px] md:h-[282px] md:w-[400px]">
            <Image src="/clfheadlogo.png" alt="Check Local First" fill loading="eager" sizes="(min-width: 768px) 400px, 288px" className="object-contain" />
          </h1>
          <SearchBar placeholder={COPY.searchPlaceholder} shortPlaceholder={COPY.searchPlaceholderPhone} className="w-full max-w-[760px]" />
          <p className={`${satisfy.className} relative whitespace-nowrap text-[min(6.9vw,30px)] md:text-[46px] leading-[1.3] text-cream-warm`}>{COPY.tagline}</p>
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
        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.storiesHeading} />
          {/* Taller photos here, so the baker's bread fits. text-pretty keeps a lone last word off its own line. */}
          <div className="[&_p]:text-pretty [&_:has(>img)]:aspect-[7/6] md:[&_:has(>img)]:aspect-auto md:[&_:has(>img)]:min-h-[480px]">
            <PhotoStories stories={STORIES} />
          </div>
        </Section>

        <Section>
          <SectionHeading title={COPY.featuredHeading} />
          <div className="grid overflow-hidden rounded-[20px] md:grid-cols-2">
            <Link href={`/businesses/${featured.slug}`} tabIndex={-1} aria-hidden="true" className="relative block aspect-square overflow-hidden bg-forest-dark">
              <StoredPhoto photo={featured.photo} alt="" sizes="(min-width: 768px) 560px, 100vw" />
            </Link>
            <div className="flex flex-col justify-center gap-5 bg-terracotta-ink p-7 md:p-8 lg:p-12 text-cream-warm">
              <div className="flex flex-col gap-2">
                <h3 className="font-display font-bold text-balance text-[26px] lg:text-[34px] leading-[1.15] tracking-[-0.5px]">{featured.name}</h3>
                <p className="accent-type text-[15px]">{featured.category}</p>
              </div>
              {featured.description && (
                <p className="font-body text-[17px] lg:text-[19px] leading-[1.6] line-clamp-6">
                  <TextWithBreaks text={featured.description} />
                </p>
              )}
              <Link href={`/businesses/${featured.slug}`} aria-label={`${COPY.featuredLink}: ${featured.name}`} className={`${LIGHT_BUTTON} text-terracotta-ink`}>
                {COPY.featuredLink}
              </Link>
            </div>
          </div>
        </Section>

        <Section tone="bg-cream-muted">
          <SectionHeading title={COPY.joinHeading} />
          <div className="grid overflow-hidden rounded-[20px] md:grid-cols-2">
            {JOIN.map(({ heading, body, link, href, panel, button }) => (
              <div key={href} className={`flex flex-col gap-4 p-7 md:p-8 lg:p-12 text-cream-warm ${panel}`}>
                <h3 className="font-display font-bold text-[22px] lg:text-[26px] leading-[1.2] tracking-[-0.5px]">{heading}</h3>
                <p className="font-body text-[17px] lg:text-[19px] leading-[1.6]">{body}</p>
                <Link href={href} className={`mt-auto ${LIGHT_BUTTON} ${button}`}>
                  {link}
                </Link>
              </div>
            ))}
          </div>
        </Section>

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
                <Image src={src} alt="" fill sizes="(min-width: 768px) 280px, 50vw" className="object-cover" style={{ objectPosition: position }} />
              </a>
            ))}
          </div>
        </Section>
      </main>
      <Footer />
    </>
  );
}
