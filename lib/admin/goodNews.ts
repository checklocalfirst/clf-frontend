import type { ListingActivity } from "./analytics";

/** What to tell an owner whose listing shoppers love. Tessa or the team sends it by hand. */
export interface GoodNews {
  /** For an Instagram DM: short, and no link. */
  dm: string;
  subject: string;
  email: string;
}

type Counted = Pick<ListingActivity, "id" | "views" | "clicks">;

/** The ids of the three listings shoppers opened and clicked the most, out of every live one. */
export function topThree(listings: readonly Counted[]): ReadonlySet<number> {
  const busiest = listings.filter(({ views, clicks }) => views + clicks > 0).sort((a, b) => b.views + b.clicks - (a.views + a.clicks));
  return new Set(busiest.slice(0, 3).map(({ id }) => id));
}

const times = (n: number) => (n === 1 ? "once" : `${n.toLocaleString("en-US")} times`);

/** The message, with the listing's real numbers. Only a top 3 listing is told it's in the top 3. */
export function goodNews({ name, views, clicks }: Pick<ListingActivity, "name" | "views" | "clicks">, { top, firstName }: { top: boolean; firstName?: string | null }): GoodNews {
  const hi = firstName ? `Hi ${firstName}!` : "Hi!";
  const news = top ? `${name} is one of the top 3 businesses on Check Local First right now!` : `Shoppers are loving ${name} on Check Local First!`;
  const numbers = `In the last 30 days, people looked at your listing ${times(views)} and clicked to learn more ${times(clicks)}.`;
  return {
    dm: `${hi} We have good news. ${news} ${numbers} We thought you'd want to know. Thank you for being part of this!`,
    subject: top ? "You're in the top 3 on Check Local First!" : `Shoppers are loving ${name}!`,
    email: [
      hi,
      `We have good news. ${news}`,
      numbers,
      "You can see all of your numbers on your dashboard any time:\nhttps://www.checklocalfirst.com/dashboard/analytics",
      "Thank you for being part of this!",
      "The Check Local First team",
    ].join("\n\n"),
  };
}

/** A new Gmail message with everything filled in. Nothing is sent until someone presses Send there. */
export function gmailLink(to: string, subject: string, body: string): string {
  return `https://mail.google.com/mail/?${new URLSearchParams({ view: "cm", fs: "1", to, su: subject, body })}`;
}
