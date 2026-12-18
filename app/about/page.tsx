import type { Metadata } from "next";
import Image from "next/image";
import type { ReactNode } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchBar from "@/components/SearchBar";
import RoleAwareLink from "@/components/RoleAwareLink";

// A chapter is a short heading, a photo and a few paragraphs. On desktop the photo
// is cropped to a square beside the text (`focus` is the CSS object-position that
// keeps the subject in frame); on phones it is shown whole, so each photo carries
// its real width and height.
type StoryChapter = {
  heading: string;
  photo: { src: string; alt: string; width: number; height: number; focus?: string };
  paragraphs: string[];
};

export const metadata: Metadata = {
  title: "About",
  description:
    "The story behind Check Local First — why we built a directory dedicated to helping Reno shoppers find and support independently owned businesses.",
  alternates: { canonical: "/about" },
};

// The Check Local First story, in three short chapters laid out the same way
// as Tessa's story below: one photo per chapter, alternating sides on desktop.
const STORY_CHAPTERS: StoryChapter[] = [
  {
    heading: "Shopping Local Should Be Easy",
    photo: { src: "/basket.JPG", alt: "A shopper carrying a basket of fresh vegetables", width: 1206, height: 1786 },
    paragraphs: [
      "Everyone wants to shop locally - but it's not always easy. Check Local First makes it convenient to find, support, and invest in the local businesses that make our community what it is. When shopping local is simple, people do more of it, and the whole community is better for it.",
    ],
  },
  {
    heading: "One Place To Look",
    photo: { src: "/renomarket.JPG", alt: "A row of local vendor booths at a Reno market", width: 1536, height: 2304 },
    paragraphs: [
      "So we built Check Local First to fix exactly that: one place to actually find the local businesses in Reno, without wading through ads, chains, or guesswork.",
    ],
  },
  {
    heading: "Real People, Real Places",
    photo: { src: "/people.JPG", alt: "Neighbors walking through a Reno market", width: 1536, height: 2304 },
    paragraphs: [
      "Real people, real places, real stories — every purchase here is a small reinvestment in the neighbors, makers, and small businesses that make this city ours. When you join, you're not just signing up — you're becoming part of a community that chooses local first.",
    ],
  },
];

// Tessa's story, in four short chapters. The paragraphs are Tessa's own words:
// keep them exactly as written.
const FOUNDER_CHAPTERS: StoryChapter[] = [
  {
    heading: "Why Local",
    photo: { src: "/thenest.jpg", alt: "Tessa Miller waving in front of The Nest", width: 1179, height: 1567, focus: "50% 35%" },
    paragraphs: [
      "Call me a crazy optimist, but I believe a lot of the world's problems can be solved by shifting our focus to our local communities.",
      "My name is Tessa and I own the Nest, a vintage boutique right here in Reno. I've been in business in this area for over 20 years now. In that time, I've seen us go from looking up mom and pop businesses in the phone book and going to them in the flesh to getting cheap crap delivered to our doors through online shopping.",
    ],
  },
  {
    heading: "How It Started",
    photo: { src: "/about-nest-shelves.jpg", alt: "Shelves of vintage kitchenware and household goods at The Nest", width: 1600, height: 1068 },
    paragraphs: [
      "I started Check Local First after receiving a ton of positive feedback from creating a local holiday shopping guide called the Reno Nice List. As depressed as I get at the state of the world and humanity sometimes, I got a boost from realizing that there are a lot of people out there who want to shop small and local and support their neighbors instead of greedy billionaires.",
      "Friends began to constantly text asking where they could get toilet brushes and non-toxic hand soap and all sorts of random necessities locally. And I would oblige, but it got me thinking that if we had a resource where you could search for these things, then people would be more likely to shop small and local.",
    ],
  },
  {
    heading: "Convenience Isn't Everything",
    photo: { src: "/about-nest-inside.jpg", alt: "Vintage furniture and decor inside The Nest", width: 1600, height: 1064 },
    paragraphs: [
      "The thing is, we've been thoroughly programmed that convenience is king and cheap items save us money. (I could write essays about how that's not true, but we won't get into that here…) And undoing this programming and its subsequent habits is no small feat. But every journey starts with one small step.",
      "It has become hard to argue with the luxury of perceived convenience these days. That's why I thought if we could make a searchable directory of trusted local businesses, then it would be easier to Check Local First before sending our hard earned money out of the community to line the pockets of a handful of billionaires.",
    ],
  },
  {
    heading: "Why I Keep Going",
    photo: { src: "/about-nest-storefront.jpg", alt: "The Nest storefront in Reno", width: 1600, height: 1009 },
    paragraphs: [
      "This has been a true labor of love. As a single mom small business owner, an undertaking like this is no small feat. But I keep seeing my fellow business owner friends go out of business, and things are getting tougher and tougher in my business.",
      "I believe so strongly in this, and I am not the type to go down without a fight. Supporting small businesses and my local community isn't just a schtick for me. It's a way of life.",
      "I hope you'll join me in committing to Check Local First.",
    ],
  },
];

const MOBILE_STORY_HEADING = (
  <>The Check<br />Local First<br />Story</>
);

const COPY = {
  storyDesktopHeading: "THE CHECK LOCAL FIRST STORY",
  storyMobileEyebrow: "Our story",
  founderEyebrowDesktop: "MEET THE FOUNDER",
  founderEyebrowMobile: "Meet the founder",
  founderHeading: "Tessa's Story",
  signatureClosing: "With gratitude,",
  signatureName: "Tessa Miller, Founder",
  joinCtaDesktop: "JOIN THE COMMUNITY",
  joinHeadingMobile: "Come find your people",
  joinCtaMobile: "Join the community",
};

export default function AboutPage() {
  return (
    <>
      <Header />

      {/* Search bar row — desktop: centered 880px | mobile: 20px margins */}
      <div className="bg-[#faf6e9] border-b border-[#dbe0d9] flex justify-center px-5 py-[14px] md:py-6">
        <SearchBar className="w-full md:w-[880px]" />
      </div>

      {/* ════════════════════════════════
          STORY — heading, then chapters with photos
      ════════════════════════════════ */}

      {/* Desktop */}
      <section className="hidden md:flex flex-col items-center bg-[#faf6e9] px-10 lg:px-20 pt-16 pb-[64px]">
        <h1 className="font-display font-bold text-[64px] text-[#151814] uppercase leading-[1.1] text-center mb-12">
          {COPY.storyDesktopHeading}
        </h1>
        <ChapterRows chapters={STORY_CHAPTERS} />
      </section>

      {/* Mobile */}
      <section className="md:hidden bg-[#faf6e9] flex flex-col gap-5 items-center text-center pt-[44px] pb-[36px] px-[28px]">
        <p className="font-display font-bold text-[9px] text-tan-ink tracking-[3px] uppercase w-full">
          {COPY.storyMobileEyebrow}
        </p>
        <h1 className="font-display font-bold text-[34px] text-[#151814] uppercase tracking-[0.5px] leading-[42px] w-full">
          {MOBILE_STORY_HEADING}
        </h1>
      </section>
      <section className="md:hidden bg-[#faf6e9] pb-[52px]">
        <ChapterStack chapters={STORY_CHAPTERS} />
      </section>

      {/* ════════════════════════════════
          BOTTOM — desktop only
      ════════════════════════════════ */}
      <section className="hidden md:flex flex-col items-center gap-12 bg-[#faf6e9] px-10 lg:px-20 pt-16 pb-24">
        {/* Founder block: chapters with the photo on alternating sides */}
        <div className="flex flex-col w-full max-w-[1120px]">
          <p className="font-display font-bold text-[13px] text-tan-ink uppercase tracking-widest mb-5">{COPY.founderEyebrowDesktop}</p>
          <h2 className="font-display font-bold text-[40px] text-[#151814] mb-10">{COPY.founderHeading}</h2>
          <ChapterRows
            chapters={FOUNDER_CHAPTERS}
            closing={
              <div className="font-body italic text-[17px] text-[#151814] leading-[1.75]">
                <p>{COPY.signatureClosing}</p>
                <p>{COPY.signatureName}</p>
              </div>
            }
          />
        </div>

        <RoleAwareLink
          cta="sign-up"
          className="bg-[#2c3b2a] text-[#f0edd8] font-display font-bold text-[20px] uppercase px-12 py-5 rounded-[2px] hover:opacity-90 transition-opacity"
        >
          {COPY.joinCtaDesktop}
        </RoleAwareLink>

      </section>

      {/* ════════════════════════════════
          FOUNDER BLOCK — mobile only
      ════════════════════════════════ */}
      <section className="md:hidden bg-[#f4f3ee] flex flex-col">
        <div className="flex items-center justify-center pt-[52px] pb-[22px] px-[28px]">
          <p className="font-display font-bold text-[9px] text-tan-ink tracking-[3px] uppercase text-center w-full">
            {COPY.founderEyebrowMobile}
          </p>
        </div>
        <h2 className="font-display font-bold text-[24px] text-[#253022] uppercase tracking-[0.5px] leading-[30px] px-[28px] pb-[28px]">
          {COPY.founderHeading}
        </h2>
        <div className="pb-[52px]">
          <ChapterStack
            chapters={FOUNDER_CHAPTERS}
            closing={
              <div className="font-body italic text-[12px] text-[#596155] leading-[22px]">
                <p>{COPY.signatureClosing}</p>
                <p>{COPY.signatureName}</p>
              </div>
            }
          />
        </div>
      </section>

      {/* ════════════════════════════════
          JOIN CTA — mobile only
      ════════════════════════════════ */}
      <section className="md:hidden bg-[#faf6e9] flex flex-col items-center gap-[22px] pt-[56px] pb-[64px] px-[28px]">
        <h2 className="font-display font-bold text-[18px] text-[#253022] uppercase tracking-[0.5px] leading-[26px] text-center">
          {COPY.joinHeadingMobile}
        </h2>
        <RoleAwareLink
          cta="sign-up"
          className="bg-[#151814] text-[#faf6e9] font-display font-bold text-[10px] tracking-[1.8px] uppercase px-[30px] py-4 rounded-[2px] hover:opacity-90 transition-opacity"
        >
          {COPY.joinCtaMobile}
        </RoleAwareLink>
      </section>

      <Footer />
    </>
  );
}

// Desktop: one row per chapter, a square photo switching sides each time.
// `closing` (e.g. a signature) goes under the last chapter's text.
function ChapterRows({ chapters, closing }: { chapters: StoryChapter[]; closing?: ReactNode }) {
  return (
    <div className="flex flex-col gap-14 w-full max-w-[1120px]">
      {chapters.map((chapter, i) => (
        <div key={chapter.heading} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-12 items-center [&>*]:min-w-0 [&:nth-child(even)]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <div className={`relative aspect-square rounded-[12px] overflow-hidden ${i % 2 === 1 ? "order-2" : ""}`}>
            <Image
              src={chapter.photo.src}
              alt={chapter.photo.alt}
              fill
              sizes="(min-width: 1280px) 440px, 35vw"
              className="object-cover"
              style={{ objectPosition: chapter.photo.focus ?? "center" }}
            />
          </div>
          <div className="flex flex-col gap-5">
            <h3 className="font-display font-bold text-[22px] text-[#2c3b2a]">{chapter.heading}</h3>
            {chapter.paragraphs.map((p) => (
              <p key={p} className="font-body text-[17px] text-[#151814] leading-[1.75]">
                {p}
              </p>
            ))}
            {i === chapters.length - 1 && closing}
          </div>
        </div>
      ))}
    </div>
  );
}

// Phone: each chapter's photo, full width and uncropped, above its text.
function ChapterStack({ chapters, closing }: { chapters: StoryChapter[]; closing?: ReactNode }) {
  return (
    <div className="flex flex-col gap-[44px]">
      {chapters.map((chapter, i) => (
        <div key={chapter.heading} className="flex flex-col gap-[18px]">
          <Image
            src={chapter.photo.src}
            alt={chapter.photo.alt}
            width={chapter.photo.width}
            height={chapter.photo.height}
            sizes="100vw"
            className="w-full h-auto"
          />
          <div className="flex flex-col gap-[14px] px-[28px]">
            <h3 className="font-display font-bold text-[15px] text-[#253022] uppercase tracking-[0.5px] leading-[22px]">
              {chapter.heading}
            </h3>
            {chapter.paragraphs.map((p) => (
              <p key={p} className="font-body text-[12px] text-[#423926] leading-[22px]">
                {p}
              </p>
            ))}
            {i === chapters.length - 1 && closing}
          </div>
        </div>
      ))}
    </div>
  );
}
