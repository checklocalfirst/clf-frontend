/**
 * "Who Belongs on Check Local First": the conditions every business meets, and the words
 * its owner agrees to. The public page, sign-up and the owners' dashboard all read from
 * here, so what people agree to is always what the page says.
 *
 * Tessa approved this wording on Dec 31, 2026. Change CONDITIONS_VERSION whenever the
 * conditions or CONFIRMATION change: the API keeps it with each confirmation.
 */
export const CONDITIONS_VERSION = "2026-12-31";

export const CONDITIONS_HREF = "/who-belongs";
export const CONDITIONS_TITLE = "Who Belongs on Check Local First";

export const CONDITIONS_INTRO =
  "When someone finds a business on Check Local First, they should be able to trust that it truly belongs to their community. Every business earns its place by being local first.";

export const CONDITIONS: readonly { title: string; body: string }[] = [
  {
    title: "It's rooted in your community.",
    body: "You live in the community where you do business and local owners hold more than half of it. If you've moved away, it still counts when you started the business there, still own more than half, stay active in running it and keep its home base there.",
  },
  {
    title: "It's really yours.",
    body: "You own the business itself and are free to run it, grow it or pass it on.",
  },
  {
    title: "You make the decisions.",
    body: "You choose what you sell, what you charge and who you buy from.",
  },
  {
    title: "The money stays with you.",
    body: "You keep what you earn, free of any cut to a franchise or parent company.",
  },
];

export const COMMUNITY =
  "Check Local First is made up of local communities. Each one covers a city and the towns around it, and the same four conditions apply in all of them. Your business belongs to the community where it's rooted, even when it has locations in other places.";

export type Fit = "Yes" | "No" | "Ask us";

export const EXAMPLES: readonly { business: string; fit: Fit; why: string }[] = [
  { business: "Home-based, online, mobile, food truck or market vendor", fit: "Yes", why: "A storefront is optional" },
  { business: "Several locations under the same local owners", fit: "Yes", why: "Growing is a good thing" },
  { business: "A shop that carries national brands", fit: "Yes", why: "What matters is who owns the shop" },
  { business: "Your own business in a rented chair, room or suite", fit: "Yes", why: "The business is yours" },
  { business: "A locally owned store in a co-op", fit: "Yes", why: "The store owners own the brand together" },
  { business: "A franchise, even with a local owner", fit: "No", why: "The brand sets the rules and takes a share of sales" },
  { business: "A national chain with a local manager", fit: "No", why: "It's run locally but owned elsewhere" },
  { business: "Owned by stock market shareholders or an investment firm", fit: "No", why: "The owners are outside your community" },
  { business: "Selling for a direct sales company", fit: "No", why: "The company decides the products and the pay" },
  { business: "A local nonprofit, or an agent working under a national brand", fit: "Ask us", why: "We'll look at it together" },
];

/** What the owner agrees to, word for word. */
export const CONFIRMATION =
  "I've read this page and my business meets all four conditions. I'll tell Check Local First if that ever changes. I understand that a listing stays up only while the business meets them.";

export const CONFIRMATION_MISSING = "Read the page and check this box to keep going.";
