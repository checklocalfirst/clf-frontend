import Image from "next/image";
import SupportLink from "@/components/listing/SupportLink";

/** Short, and in the order they show on the listing (Tessa, Dec 2026). */
const NEEDS = [
  { title: "Your logo, if you have one.", text: "" },
  { title: "A main photo.", text: "Your shop, your work, or you doing what you do." },
  { title: "At least 5 gallery photos.", text: "10 or more is ideal, and even more is best. Showcase what you do!" },
  { title: "A photo of you.", text: "People like to know who they're supporting." },
];

const WORKS_WELL = [
  "Photos taken by a photographer, or ones that look like they were",
  "Sharp and well lit, with your business as the main thing in the picture",
  "A wide photo for your main photo",
  "The full-size original file",
  "Real photos of your own business",
];

const LEAVE_OUT = [
  "Quick phone snapshots, selfies and screenshots",
  "Flyers, collages, heavy filters, and photos with words or logos added on top",
  "Stock photos and AI-made pictures",
];

/** From The Nest, Tessa's own shop, so no other business has to give permission. */
const EXAMPLES = [
  { src: "/photo-guide/inside.jpg", alt: "Example: inside a shop, with furniture, lamps and paintings" },
  { src: "/photo-guide/products.jpg", alt: "Example: coats on a rack" },
  { src: "/photo-guide/owner.jpg", alt: "Example: the owner smiling outside the shop" },
];

function GuideList({ title, items }: { title: string; items: readonly string[] }) {
  return (
    <div>
      <p className="font-body text-[14px] font-semibold text-[#423926]">{title}</p>
      <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
        {items.map((item) => (
          <li key={item} className="font-body text-[14px] leading-[1.5] text-[#423926]">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The photo guide every owner sees before adding photos, at sign-up (the wizard's photos
 * step) and on /dashboard/photos. Tessa approved the wording (Dec 2026): it asks for
 * professional photos up front, so nobody has to be told later that theirs aren't.
 */
export default function PhotoGuide({ headingLevel }: { headingLevel: 2 | 3 }) {
  const Heading = `h${headingLevel}` as const;
  return (
    <section aria-labelledby="photo-guide" className="flex flex-col gap-5 rounded-[16px] border border-[#dbe0d9] bg-[#faf6e9] p-5 md:p-6">
      <div>
        <Heading id="photo-guide" className="font-display text-[18px] font-bold text-[#423926]">
          Photos for your listing
        </Heading>
        <p className="mt-1 font-body text-[14px] leading-[1.5] text-[#423926]">
          Every listing uses high-quality, professional photos. Here&apos;s what yours needs:
        </p>
      </div>

      <ul className="flex list-disc flex-col gap-2 pl-5">
        {NEEDS.map(({ title, text }) => (
          <li key={title} className="font-body text-[14px] leading-[1.5] text-[#423926]">
            <strong className="font-semibold">{title}</strong> {text}
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-3 gap-2 md:gap-3">
        {EXAMPLES.map(({ src, alt }) => (
          <div key={src} className="relative aspect-square overflow-hidden rounded-[8px]">
            <Image src={src} alt={alt} fill sizes="(min-width: 768px) 240px, 33vw" className="object-cover" />
          </div>
        ))}
      </div>

      {/* Closed to start with: a busy owner sees what's needed and gets going (Tessa, Dec 2026). */}
      <details className="group">
        <summary className="cursor-pointer font-body text-[14px] font-semibold text-[#2c4a34] underline">Photo tips: what works well and what to leave out</summary>
        <div className="mt-4 flex flex-col gap-5">
          <div className="grid gap-5 md:grid-cols-2">
            <GuideList title="What works well:" items={WORKS_WELL} />
            <GuideList title="Please leave out:" items={LEAVE_OUT} />
          </div>
    
          <p className="font-body text-[14px] leading-[1.5] text-[#423926]">
            No storefront? Show your booth, your tools, or a finished job. Photos from your own website or Instagram are fine, as long as they&apos;re yours to use.
          </p>
        </div>
      </details>

      <p className="font-body text-[14px] leading-[1.5] text-[#423926]">
        Don&apos;t have professional photos yet? We can come take them for you.{" "}
        <SupportLink subject="Photos for my listing">Email us to set it up</SupportLink>.
      </p>
    </section>
  );
}
