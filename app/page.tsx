import Image from "next/image";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchBar from "@/components/SearchBar";
import NeighborsCarousel from "@/components/NeighborsCarousel";
import StoredPhoto from "@/components/photos/StoredPhoto";
import TextWithBreaks from "@/components/TextWithBreaks";
import { PhotoStories, Section, SectionHeading, type PhotoStory } from "@/components/membership/sections";
import { getEnrichedBusinesses, type Category, type EnrichedBusiness } from "@/lib/directory";
import { FOLLOW_PHOTOS, INSTAGRAM_URL } from "@/lib/site";
import { placeLine } from "@/lib/listing/address";

// Built from the same pieces as the About and membership pages, so they look like one set.
const COPY = {
  heading: "It's Probably Just Down the Street",
  intro: "Search Reno's local businesses for whatever you need.",
  searchPlaceholder: "Try candles, haircuts or coffee...",
  neighborsHeading: "Meet Your Neighbors",
  neighbors: "Reno's local businesses, in a new mix every time you visit.",
  voteHeading: "Every Dollar Is a Vote",
  vote: "Spend it with a neighbor and you've voted for the bakery on the corner, the shop with the creaky floor and the person who remembers your name.",
  voteAnswer: "That's the town we want to live in.",
  voteLink: "Read how it all started",
  featuredHeading: "Today's Featured Business",
  featuredLink: "Meet them",
  storiesHeading: "What Are You in the Mood For?",
  joinHeading: "There's Room for You Here",
  followHeading: "Follow the Community",
  handle: "@checklocalfirstreno",
};

const STORIES: readonly PhotoStory[] = [
  {
    heading: "A Gift With a Story",
    body: "Nobody else is bringing one of these to the party. When they open it and ask where you found it, you'll have a good answer.",
    photo: { src: "/about-nest-shelves.jpg", alt: "Shelves of vintage dishes, tins and glassware at The Nest" },
    business: { name: "The Nest", slug: "the-nest" },
  },
  {
    heading: "Bread From a Real Baker",
    body: "Somebody was up before the sun to bake that loaf. Ask which one is their favorite. You'll probably go home with two.",
    photo: { src: "/home/baker.jpg", alt: "A baker smiling behind a wooden crate of fresh loaves", focus: "50% 24%" },
  },
  {
    heading: "An Afternoon With No Plan",
    body: "Wander the market. Try a sample of something you can't pronounce. Run into somebody you haven't seen in years.",
    photo: { src: "/home/market-street.jpg", alt: "People walking past the tents at a Reno street market", focus: "50% 72%" },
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
    body: "Somebody nearby is looking for exactly what you do. Let's introduce you.",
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

const MAX_CATEGORIES = 5;

/** The categories with the most businesses, fullest first. */
function topCategories(businesses: readonly EnrichedBusiness[]): Category[] {
  const counts = new Map<string, { category: Category; count: number }>();
  for (const category of businesses.flatMap((b) => b.categories)) {
    const entry = counts.get(category.slug) ?? { category, count: 0 };
    entry.count += 1;
    counts.set(category.slug, entry);
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count)
    .slice(0, MAX_CATEGORIES)
    .map(({ category }) => category);
}

export const revalidate = 60;

export default async function HomePage() {
  // One API request: GET /businesses includes each business's main photo and categories.
  // If the API is down or cold-starting, render the page without listings rather than
  // failing the whole build or request; revalidate (above) fills them in within a minute.
  const businesses = await getEnrichedBusinesses().catch(() => []);
  const categories = topCategories(businesses);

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
      <main>
        <section className="bg-cream-warm px-5 md:px-10 pt-12 md:pt-20 pb-14 md:pb-20">
          <div className="mx-auto w-full max-w-[1120px] flex flex-col items-center gap-6 text-center">
            <h1 className="font-display font-bold text-[34px] md:text-[56px] leading-[1.1] tracking-[-1px] text-balance text-brown">{COPY.heading}</h1>
            <p className="font-body text-[20px] md:text-[24px] leading-[1.5] text-balance text-brown">{COPY.intro}</p>
            <SearchBar placeholder={COPY.searchPlaceholder} className="w-full max-w-[760px]" />
            {categories.length > 0 && (
              <nav aria-label="Browse by category">
                <ul className="flex flex-wrap justify-center gap-2 md:gap-3">
                  {categories.map(({ slug, name }) => (
                    <li key={slug}>
                      <Link
                        href={`/categories/${slug}`}
                        className="inline-flex min-h-11 items-center rounded-full border border-forest px-4 font-body text-[15px] md:text-[16px] text-forest hover:bg-forest hover:text-white transition-colors"
                      >
                        {name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
            <div className="relative mt-4 md:mt-6 w-full aspect-square md:aspect-[16/9] overflow-hidden rounded-[20px] bg-forest-dark">
              <Image
                src="/mainpage2.JPG"
                alt="A farmers' market under the trees across the pond in a Reno park"
                fill
                // The page's largest paint.
                preload
                sizes="(min-width: 1200px) 1120px, 100vw"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-forest-dark/35" />
              <Image
                src="/clfheadlogo.png"
                alt="Check Local First"
                fill
                loading="eager"
                sizes="(min-width: 768px) 560px, 80vw"
                className="object-contain p-[12%] md:p-[9%]"
              />
            </div>
          </div>
        </section>

        {neighbors.length > 0 && (
          <NeighborsCarousel heading={COPY.neighborsHeading} intro={COPY.neighbors} businesses={neighbors} />
        )}

        <Section tone="bg-forest">
          <SectionHeading light title={COPY.voteHeading}>
            {COPY.vote}
            <strong className="block mt-4 font-bold">{COPY.voteAnswer}</strong>
            <Link href="/about" className="mt-4 inline-block underline underline-offset-4 hover:no-underline">
              {COPY.voteLink}
            </Link>
          </SectionHeading>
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
                <p className="font-body text-[16px]">{featured.category}</p>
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
          <SectionHeading title={COPY.storiesHeading} />
          <PhotoStories stories={STORIES} />
        </Section>

        <Section>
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

        <Section tone="bg-cream-muted">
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
