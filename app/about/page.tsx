import type { Metadata } from "next";
import Image from "next/image";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SearchBar from "@/components/SearchBar";
import RoleAwareLink from "@/components/RoleAwareLink";

export const metadata: Metadata = {
  title: "About",
  description:
    "The story behind Check Local First — why we built a directory dedicated to helping Reno shoppers find and support independently owned businesses.",
  alternates: { canonical: "/about" },
};

// Same five placeholders used on both breakpoints — desktop lays them out in a row,
// mobile in a horizontally-scrolling strip.
const STORY_PHOTOS = ["/community.JPG", "/people.JPG", "/mainpage3.JPG", "/basket.JPG", "/renomarket.JPG"];

const STORY_PARAGRAPHS = [
  "Everyone wants to shop locally - but it's not always easy. Check Local First makes it convenient to find, support, and invest in the local businesses that make our community what it is. When shopping local is simple, people do more of it, and the whole community is better for it.",
  "So we built Check Local First to fix exactly that: one place to actually find the local businesses in Reno, without wading through ads, chains, or guesswork.",
  "Real people, real places, real stories — every purchase here is a small reinvestment in the neighbors, makers, and small businesses that make this city ours. When you join, you're not just signing up — you're becoming part of a community that chooses local first.",
];

// Tessa's story, in four short chapters. Each one has a photo, and the photo
// switches sides from one chapter to the next on desktop. Photos are shown whole
// (never cropped), so each entry carries the image's real width and height.
// The paragraphs are Tessa's own words: keep them exactly as written.
type FounderChapter = {
  heading: string;
  photo: { src: string; alt: string; width: number; height: number };
  paragraphs: string[];
};

const FOUNDER_CHAPTERS: FounderChapter[] = [
  {
    heading: "Why Local",
    photo: { src: "/thenest.jpg", alt: "Tessa Miller waving in front of The Nest", width: 1179, height: 1567 },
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
          STORY — heading, narrative, photo row
      ════════════════════════════════ */}

      {/* Desktop */}
      <section className="hidden md:flex flex-col items-center bg-[#faf6e9] px-[180px] pt-16 pb-[64px]">
        <h1 className="font-display font-bold text-[64px] text-[#151814] uppercase leading-[1.1] text-center mb-10">
          {COPY.storyDesktopHeading}
        </h1>
        <div className="flex flex-col gap-7 items-center text-center max-w-[820px] mb-12">
          {STORY_PARAGRAPHS.map((p) => (
            <p key={p} className="font-body text-[18px] text-[#151814] leading-[1.7]">
              {p}
            </p>
          ))}
        </div>
        <div className="grid grid-cols-5 gap-4 w-full">
          {STORY_PHOTOS.map((src, i) => (
            <div key={i} className="relative h-[280px] rounded-[4px] overflow-hidden">
              <Image src={src} alt="" fill sizes="20vw" className="object-cover" />
            </div>
          ))}
        </div>
      </section>

      {/* Mobile */}
      <section className="md:hidden bg-[#faf6e9] flex flex-col gap-5 items-center text-center pt-[44px] pb-[36px] px-[28px]">
        <p className="font-display font-bold text-[9px] text-tan-ink tracking-[3px] uppercase w-full">
          {COPY.storyMobileEyebrow}
        </p>
        <h1 className="font-display font-bold text-[34px] text-[#151814] uppercase tracking-[0.5px] leading-[42px] w-full">
          {MOBILE_STORY_HEADING}
        </h1>
        <div className="flex flex-col gap-5 w-full">
          {STORY_PARAGRAPHS.map((p) => (
            <p key={p} className="font-body text-[12px] text-[#596155] leading-[22px] w-full">
              {p}
            </p>
          ))}
        </div>
      </section>
      <section className="md:hidden flex gap-3 overflow-x-auto px-[28px] pb-[52px] scrollbar-none">
        {STORY_PHOTOS.map((src, i) => (
          <div key={i} className="relative w-[120px] h-[140px] flex-shrink-0 rounded-[4px] overflow-hidden">
            <Image src={src} alt="" fill sizes="120px" className="object-cover" />
          </div>
        ))}
      </section>

      {/* ════════════════════════════════
          BOTTOM — desktop only
      ════════════════════════════════ */}
      <section className="hidden md:flex flex-col items-center gap-12 bg-[#faf6e9] px-10 lg:px-20 py-[120px]">
        {/* Founder block: chapters with the photo on alternating sides */}
        <div className="flex flex-col w-full max-w-[1120px]">
          <p className="font-display font-bold text-[13px] text-tan-ink uppercase tracking-widest mb-5">{COPY.founderEyebrowDesktop}</p>
          <h2 className="font-display font-bold text-[40px] text-[#151814] mb-14">{COPY.founderHeading}</h2>
          <div className="flex flex-col gap-24">
            {FOUNDER_CHAPTERS.map((chapter, i) => (
              <div key={chapter.heading} className="grid grid-cols-2 gap-16 items-center [&>*]:min-w-0">
                <div className={i % 2 === 1 ? "order-2" : undefined}>
                  <Image
                    src={chapter.photo.src}
                    alt={chapter.photo.alt}
                    width={chapter.photo.width}
                    height={chapter.photo.height}
                    sizes="(min-width: 1280px) 560px, 45vw"
                    className="w-full h-auto rounded-[12px]"
                  />
                </div>
                <div className="flex flex-col gap-5">
                  <h3 className="font-display font-bold text-[22px] text-[#2c3b2a]">{chapter.heading}</h3>
                  {chapter.paragraphs.map((p) => (
                    <p key={p} className="font-body text-[17px] text-[#151814] leading-[1.75]">
                      {p}
                    </p>
                  ))}
                  {i === FOUNDER_CHAPTERS.length - 1 && (
                    <div className="font-body italic text-[17px] text-[#151814] leading-[1.75]">
                      <p>{COPY.signatureClosing}</p>
                      <p>{COPY.signatureName}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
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
        <div className="flex flex-col gap-[44px] pb-[52px]">
          {FOUNDER_CHAPTERS.map((chapter, i) => (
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
                {i === FOUNDER_CHAPTERS.length - 1 && (
                  <div className="font-body italic text-[12px] text-[#596155] leading-[22px]">
                    <p>{COPY.signatureClosing}</p>
                    <p>{COPY.signatureName}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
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
