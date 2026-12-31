import Image from "next/image";
import SupportLink from "@/components/listing/SupportLink";

const WORKS_WELL = [
  "Photos taken by a photographer, or ones that look like they were",
  "Sharp and well lit, with your business as the main thing in the picture",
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
          <li key={item} className="font-body text-balance text-[14px] leading-[1.5] text-[#423926]">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * What photos should be like, above the listing an owner drops them on, at sign-up and on
 * /dashboard/photos. It asks for professional photos up front, so nobody has to be told later
 * that theirs aren't (Tessa, Dec 2026). Two lines, with the rest a click away: what each
 * place needs is said in the place itself (PhotoSlot).
 */
export default function PhotoGuide() {
  return (
    <div className="flex flex-col gap-2 font-body text-[14px] leading-[1.5] text-[#423926]">
      <details className="group">
        {/* One line: what to use, with the examples a click away beside it. On a phone they wrap. */}
        <summary className="flex cursor-pointer list-none flex-wrap items-baseline gap-x-3 gap-y-1 [&::-webkit-details-marker]:hidden">
          <strong className="font-semibold">Use high-quality, professional photos.</strong>
          <span className="whitespace-nowrap font-semibold text-[#2c4a34]">
            <span className="underline">See examples and tips</span>
            <span aria-hidden="true" className="ml-1.5 inline-block transition-transform group-open:rotate-180">
              ▾
            </span>
          </span>
        </summary>
        <div className="mt-3 flex flex-col gap-6 rounded-[12px] border border-[#dbe0d9] bg-[#faf6e9] p-5">
          <div className="grid grid-cols-3 gap-2 md:gap-4">
            {EXAMPLES.map(({ src, alt }) => (
              <div key={src} className="relative aspect-square overflow-hidden rounded-[8px] md:aspect-[4/3]">
                <Image src={src} alt={alt} fill sizes="(min-width: 768px) 260px, 33vw" className="object-cover" />
              </div>
            ))}
          </div>
          <div className="grid gap-x-4 gap-y-5 md:grid-cols-2">
            <GuideList title="What works well:" items={WORKS_WELL} />
            <GuideList title="Please leave out:" items={LEAVE_OUT} />
          </div>
          <p className="text-pretty">
            <span className="block">No storefront? Show your booth, your tools, or a finished job.</span> Photos from your own website or Instagram are fine, as long as they&apos;re yours to use.
          </p>
        </div>
      </details>
      <p>
        Don&apos;t have any yet? We can come take them for you.{" "}
        <SupportLink subject="Photos for my listing">Email us to set it up</SupportLink>.
      </p>
    </div>
  );
}
