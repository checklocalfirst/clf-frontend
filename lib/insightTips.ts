import { total, viewsByWeekday, type Insights } from "./insights";
import { stepForItem, stepHref } from "./listing/steps";
import type { OwnerListing } from "./listing/types";

/**
 * "Tips to boost your numbers" on the Analytics page (Tessa, 2027-01-01: a number is useful
 * when it says what to do about it). Each tip is what we noticed in this business's own
 * numbers, then one thing to do. Worded in the positive, and never as a fault of theirs.
 */
export interface Tip {
  key: string;
  /** What their numbers say. */
  title: string;
  /** What to do about it. */
  todo: string;
  action?: { label: string; href: string } | "copy_link";
}

/** Fewer than these and a number could be luck. */
const ENOUGH = { views: 20, sources: 10, shown: 5, hours: 3 };
/** Above this, views are already turning into plenty of next steps. */
const GOOD_RATE = 0.2;

const PHOTOS = { label: "Add photos", href: "/dashboard/photos" };
const DISCOUNTS = { label: "Add a discount", href: "/dashboard/discounts" };

/** Tips for a listing's unfinished parts, in the order they help. */
const GAPS: [key: string, tip: Omit<Tip, "key" | "action">][] = [
  ["photos", { title: "Photos are the first thing people look at", todo: "Add a few of your favorites, so they can picture being there." }],
  ["links", { title: "Give people somewhere to go next", todo: "Add your website and Instagram, so they can see more of what you do." }],
  ["hours", { title: "People plan around your hours", todo: "Add them, so everyone knows when to come by." }],
  ["owner_story", { title: "People love knowing who they're buying from", todo: "Tell them who you are in Meet the owner." }],
];

/** Every tip that fits these numbers, the most useful first. Always at least one. */
export function tipsFor(insights: Insights, listing?: Pick<OwnerListing, "completeness">): Tip[] {
  const { views, actions, sources, searches, days } = insights;
  const tips: Tip[] = [];
  const gaps = new Map(
    (listing?.completeness?.items ?? []).filter(({ done, state }) => !done && state !== "pending_review").map((item) => [item.key, item])
  );

  const best = viewsByWeekday(days)?.reduce((top, row) => (row.views > top.views ? row : top));
  if (best) {
    tips.push({
      key: "day",
      title: `${best.day} is your biggest day on Check Local First`,
      todo: "Post on your Instagram or Facebook the evening before, or save your special for that day.",
    });
  }

  const picked = searches.top.find(({ opened }) => opened > 0);
  if (picked) {
    tips.push({
      key: "picked",
      title: `People who search "${picked.query}" are picking you`,
      todo: "Use those same words when you post on Instagram or Facebook. They're how your customers talk.",
    });
  }

  const passed = searches.top.filter(({ query, shown, opened }) => query !== picked?.query && shown >= ENOUGH.shown && opened / shown < GOOD_RATE).sort((a, b) => b.shown - a.shown)[0];
  if (passed) {
    tips.push({
      key: "passed",
      title: `You came up ${passed.shown} times for "${passed.query}"`,
      todo: "Add a photo that shows it, so people can see right away that you have what they want.",
      action: PHOTOS,
    });
  }

  if (views >= ENOUGH.views && total(actions) / views < GOOD_RATE) {
    tips.push(
      gaps.has("discount")
        ? { key: "discount", title: "People are looking. Give them a reason to come in", todo: "A member discount is a friendly nudge, even a small one.", action: DISCOUNTS }
        : { key: "fresh", title: "People are looking. Show them what's new", todo: "A fresh photo or a new discount gives them a reason to call or stop by.", action: PHOTOS }
    );
  }

  const found = total(sources);
  const social = sources.social ?? 0;
  if (found >= ENOUGH.sources && social / found >= GOOD_RATE) {
    tips.push({ key: "social", title: "Your social media is sending people here", todo: "Keep it going: share your listing in your stories once a week.", action: "copy_link" });
  } else {
    tips.push({ key: "share", title: "Your link can do some of the work", todo: "Put it in your Instagram bio, your emails and your next story.", action: "copy_link" });
  }

  if ((actions.hours_click ?? 0) >= ENOUGH.hours) {
    tips.push({
      key: "hours_checked",
      title: `${actions.hours_click} people checked your hours`,
      todo: "They're planning a visit. Keep your hours current, especially around holidays.",
      action: { label: "Check your hours", href: stepHref("hours") },
    });
  }

  for (const [key, tip] of GAPS) {
    const item = gaps.get(key);
    if (item) tips.push({ key, ...tip, action: key === "photos" ? PHOTOS : { label: "Add it", href: stepHref(stepForItem(item)) } });
  }
  return tips;
}
