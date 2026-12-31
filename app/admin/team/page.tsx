"use client";

import Link from "next/link";
import TeamToday from "@/components/team/home/TeamToday";
import { useAuth } from "@/lib/auth";

interface Part {
  title: string;
  about: string;
  /** Set once the part is built: the card links there instead of saying "Coming soon". */
  href?: string;
  /** Who sees it once it's built. Only admins see "Admins only" parts listed at all. */
  adminsOnly?: boolean;
}

/** The parts of the team dashboard, in the order they're being built. Each opens up here as it's ready. */
const PARTS: Part[] = [
  {
    title: "Listings board",
    about: "Every business and what its listing is waiting on: a main photo, an owner story, a review, or nothing at all.",
    href: "/admin/team/listings",
  },
  {
    title: "Social media planner",
    about: "Plan posts and reels, line up a business feature for most days, and draft captions for Tessa to approve.",
    href: "/admin/team/social",
  },
  {
    title: "Appointments",
    about: "Owners who booked a visit with us, and your own hours and days off.",
    href: "/admin/team/appointments",
  },
  { title: "Money", about: "Members paying now, money in this month, and when each free Premium ends. Straight from Stripe.", adminsOnly: true },
  { title: "How-tos", about: "The training pack and step-by-step guides in one place." },
];

/**
 * Team home: where team accounts (staff and interns) land, and where admins see what the team
 * sees. Messages to tick and to-do lists come first, then a link to each part that's built.
 */
export default function TeamHomePage() {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const parts = PARTS.filter((part) => isAdmin || !part.adminsOnly);

  return (
    <div className="flex flex-col gap-6 max-w-[760px]">
      <div className="flex flex-col gap-2">
        <h2 className="font-display font-bold text-[24px] text-[#423926]">Team home</h2>
        <p className="font-body text-[15px] text-[#596155]">
          This is where the Check Local First team starts its day. Read what&apos;s new, then get going.
        </p>
      </div>

      <TeamToday />

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {parts.map((part) => (
          <li
            key={part.title}
            className={`relative bg-white border rounded-[16px] p-5 flex flex-col gap-2 ${part.href ? "border-[#9ca889] hover:border-[#2c4a34] transition-colors" : "border-[#dbe0d9]"}`}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display font-bold text-[17px] text-[#423926]">
                {part.href ? (
                  // The link covers the whole card (after:absolute), so anywhere on it opens the part.
                  <Link href={part.href} className="after:absolute after:inset-0 hover:underline">
                    {part.title}
                  </Link>
                ) : (
                  part.title
                )}
              </h3>
              {part.href ? (
                <span className="font-body text-[12px] text-white bg-[#2c4a34] rounded-full px-3 py-1 whitespace-nowrap">Open</span>
              ) : (
                <span className="font-body text-[12px] text-[#596155] bg-[#f1ede4] rounded-full px-3 py-1 whitespace-nowrap">
                  Coming soon
                </span>
              )}
            </div>
            <p className="font-body text-[14px] text-[#596155]">{part.about}</p>
            {part.adminsOnly && <p className="font-body text-[12px] text-[#b7a78c]">Only admins see this.</p>}
          </li>
        ))}
      </ul>

      {isAdmin && (
        <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-5 flex flex-col gap-2">
          <h3 className="font-display font-bold text-[17px] text-[#423926]">Give someone team access</h3>
          <p className="font-body text-[14px] text-[#596155]">
            Ask them to make an ordinary account on the website first. Then find them in{" "}
            <Link href="/admin/users" className="text-[#2c4a34] underline hover:text-[#253022]">
              People
            </Link>
            , open their name, and choose Team. Team accounts see only this page, not owners&apos; private details,
            money, or the rest of the admin area.
          </p>
        </div>
      )}
    </div>
  );
}
