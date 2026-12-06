import { PHOTO_SIZE_RULES } from "@/lib/compressImage";

// Written to match what the review team looks for, so owners can get it right first time.
const TIPS = [
  "Use daylight or bright, even light. Dark or blurry photos are the most common reason we say no.",
  "Show your space, your products, or you and your team at work.",
  "Add one photo of yourself: people like knowing who runs the place.",
  "Wide (landscape) photos work best as the main photo.",
  "Skip added text, logos, borders, collages and heavy filters.",
  `Bigger is better: at least ${PHOTO_SIZE_RULES.recommendedLongSide} px on the long side. Most phone photos are fine.`,
  "Only use photos you took, or have permission to use.",
];

/** A short, friendly explainer of what makes a good listing photo. */
export default function PhotoTips() {
  return (
    <section aria-labelledby="photo-tips" className="rounded-[16px] border border-[#dbe0d9] bg-[#faf6e9] p-6">
      <h3 id="photo-tips" className="font-display text-[18px] font-bold text-[#423926]">
        What makes a great listing photo
      </h3>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
        {TIPS.map((tip) => (
          <li key={tip} className="font-body text-[14px] leading-[1.5] text-[#423926]">
            {tip}
          </li>
        ))}
      </ul>
    </section>
  );
}
