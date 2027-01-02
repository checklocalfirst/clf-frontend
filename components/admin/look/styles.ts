/**
 * The admin area's warmer look (Tessa, 2027-01-01): a green banner with real photos and one
 * script line, big plain headings, photo cards, and colored labels. Sizes grow with
 * --bigger (app/admin/admin.css), like the rest of the admin text.
 *
 * The pieces: Banner.tsx, cards.tsx, and the class names here.
 */
const pill =
  "inline-flex items-center justify-center rounded-full px-5 py-[9px] font-body font-semibold text-[14px] text-center transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";
/** The one main thing to do. */
export const pillPrimary = `${pill} bg-[#2c4a34] text-white hover:bg-[#253022]`;
export const pillSecondary = `${pill} border-2 border-[#2c4a34]/50 text-[#2c4a34] hover:border-[#2c4a34]`;
/** The same two for forms and lists, where a full-size pill is too much. */
const small = "inline-flex items-center justify-center rounded-full px-5 py-[10px] font-body font-semibold text-[14px] text-center transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";
export const pillSmall = {
  primary: `${small} border-2 border-[#2c4a34] bg-[#2c4a34] text-white hover:border-[#253022] hover:bg-[#253022]`,
  secondary: `${small} border-2 border-[#2c4a34]/50 bg-white text-[#2c4a34] hover:border-[#2c4a34]`,
};
/** On the green banner. */
export const pillCream = `${pill} bg-[#faf6e9] text-[#253022] hover:bg-white`;
export const pillOutline = `${pill} border-2 border-[#faf6e9]/65 text-[#faf6e9] hover:border-[#faf6e9]`;

/** The box of numbers on the green banner, and its words. */
export const bannerPanel = "flex flex-col gap-4 rounded-[18px] bg-white/8 px-5 py-4";
export const bannerText = "max-w-[760px] font-body text-[16px] leading-relaxed text-[#e6ecdf]";
/** A white card. */
export const whiteCard = "rounded-[18px] border border-[#ece5d6] bg-white";

/** A section's heading. */
export const lookTitle = "font-body font-bold text-[calc(23px*var(--bigger))] leading-[1.15] text-[#253022] text-balance";
export const lookText = "font-body text-[15px] text-[#596155]";
/** Something to add: a dashed outline in place of a card. */
export const dashedCard = "rounded-[18px] border-2 border-dashed border-[#b7a78c] hover:border-[#2c4a34] transition-colors";

export type Tone = "rust" | "gold" | "green" | "plain";
/** Label colors, readable on their own. `bar` is the strip under a small photo, `soft` a card's background. */
export const TONES: Record<Tone, { label: string; soft: string; bar: string }> = {
  rust: { label: "bg-[#a8552f] text-white", soft: "bg-[#f6e3d8]", bar: "border-[#a8552f]" },
  gold: { label: "bg-[#f3d9a4] text-[#423926]", soft: "bg-[#fdf3da]", bar: "border-[#f3d9a4]" },
  green: { label: "bg-[#cfe0c6] text-[#253022]", soft: "bg-[#e3ecdc]", bar: "border-[#cfe0c6]" },
  plain: { label: "bg-[#ece5d6] text-[#423926]", soft: "bg-[#f4f0e6]", bar: "border-[#ece5d6]" },
};
