import { total, viewsByWeekday, type InsightAction, type Insights } from "./insights";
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
const ENOUGH = { views: 20, sources: 10, shown: 5, action: 3 };
/** Above this, views are already turning into plenty of next steps. */
const GOOD_RATE = 0.2;

const PHOTOS = { label: "Add photos", href: "/dashboard/photos" };
const DISCOUNTS = { label: "Add a discount", href: "/dashboard/discounts" };

/** Tips for a listing's unfinished parts, in the order they help. */
const GAPS: [key: string, tip: Omit<Tip, "key" | "action">][] = [
  ["photos", { title: "Photos are the first thing people look at", todo: "Add a few of your favorites, so they can picture being there." }],
  ["links", { title: "Give people somewhere to go next", todo: "Add your website and social media, so they can see more of what you do." }],
  ["hours", { title: "People plan around your hours", todo: "Add them, so everyone knows when to come by." }],
  ["owner_story", { title: "People love knowing who they're buying from", todo: "Tell them who you are in Meet the owner." }],
];

type Listing = Pick<OwnerListing, "completeness">;

const gapsIn = (listing?: Listing) =>
  new Map((listing?.completeness?.items ?? []).filter(({ done, state }) => !done && state !== "pending_review").map((item) => [item.key, item]));

/** Tips for being seen more. Every one that fits these numbers, the most useful first; always at least one. */
export function tipsFor(insights: Insights, listing?: Listing): Tip[] {
  const { sources, searches, days } = insights;
  const tips: Tip[] = [];
  const gaps = gapsIn(listing);

  const best = viewsByWeekday(days)?.reduce((top, row) => (row.views > top.views ? row : top));
  if (best) {
    tips.push({
      key: "day",
      title: `${best.day} is your biggest day on Check Local First`,
      todo: "Post on your social media the evening before, or save your special for that day.",
    });
  }

  const picked = searches.top.find(({ opened }) => opened > 0);
  if (picked) {
    tips.push({
      key: "picked",
      title: `People who search "${picked.query}" are picking you`,
      todo: "Use those same words when you post on social media. They're how your customers talk.",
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

  const found = total(sources);
  const social = sources.social ?? 0;
  if (found >= ENOUGH.sources && social / found >= GOOD_RATE) {
    tips.push({ key: "social", title: "Your social media is sending people here", todo: "Keep it going: share your listing in your stories once a week.", action: "copy_link" });
  } else {
    tips.push({ key: "share", title: "Your link can do some of the work", todo: "Put it in your social media bios, your emails and your next story.", action: "copy_link" });
  }

  for (const [key, tip] of GAPS) {
    const item = gaps.get(key);
    if (item) tips.push({ key, ...tip, action: key === "photos" ? PHOTOS : { label: "Add it", href: stepHref(stepForItem(item)) } });
  }
  return tips;
}

/** How to make the most of each thing people do after looking. */
const AFTER: Record<InsightAction, (times: string) => Omit<Tip, "key">> = {
  website_click: (times) => ({ title: `People went to your website ${times}`, todo: "Put your best sellers and your hours right at the top, so it's easy to take the next step." }),
  call_click: (times) => ({ title: `People tapped to call you ${times}`, todo: "Call back anyone you miss the same day. They're ready to buy." }),
  email_click: (times) => ({ title: `People tapped to email you ${times}`, todo: "Write back the same day while you're still on their mind." }),
  address_click: (times) => ({ title: `People got directions to you ${times}`, todo: "They're on their way. Say hello and ask how they found you." }),
  hours_click: (times) => ({
    title: `People checked your hours ${times}`,
    todo: "They're planning a visit. Keep your hours current, especially around holidays.",
    action: { label: "Check your hours", href: stepHref("hours") },
  }),
  save: (times) => ({ title: `People saved you ${times}`, todo: "They want to remember you. Add new photos so there's something fresh when they come back.", action: PHOTOS }),
  discount_click: (times) => ({ title: `People opened your discount ${times}`, todo: "Make sure everyone who works with you knows about it, so it's easy to use." }),
  instagram_click: (times) => ({ title: `People went to your Instagram ${times}`, todo: "Pin your best posts to the top. They're the first thing new people see." }),
  facebook_click: (times) => ({ title: `People went to your Facebook ${times}`, todo: "Pin a post with your hours and what's new, so they see it first." }),
  yelp_click: (times) => ({ title: `People went to your Yelp page ${times}`, todo: "They're reading your reviews. Thank a few people for theirs, so new customers see you care." }),
};

/**
 * Tips for turning a look into a call, a click or a visit (Tessa, 2027-01-01), beside what
 * shoppers did next. Always at least one.
 */
export function nextStepTips({ views, actions }: Insights, listing?: Listing): Tip[] {
  const tips: Tip[] = [];
  if (views >= ENOUGH.views && total(actions) / views < GOOD_RATE) {
    tips.push(
      gapsIn(listing).has("discount")
        ? { key: "discount", title: "People are looking. Give them a reason to come in", todo: "A member discount is a friendly nudge, even a small one.", action: DISCOUNTS }
        : { key: "fresh", title: "People are looking. Show them what's new", todo: "A fresh photo or a new discount gives them a reason to call or stop by.", action: PHOTOS }
    );
  }
  tips.push({
    key: "invite",
    title: "Invite people in",
    todo: 'End your About with what to do next, like "Come see us this Saturday" or "Call to book your spot."',
    action: { label: "Edit your About", href: stepHref("about") },
  });
  const did = (Object.keys(AFTER) as InsightAction[])
    .map((key) => ({ key, n: actions[key] ?? 0 }))
    .filter(({ n }) => n >= ENOUGH.action)
    .sort((a, b) => b.n - a.n);
  for (const { key, n } of did) tips.push({ key, ...AFTER[key](`${n.toLocaleString()} times`) });
  return tips;
}
