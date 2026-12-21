"use client";

import Link from "next/link";
import { useAuth } from "@/lib/auth";

interface Part {
  title: string;
  about: string;
  /** Who sees it once it's built. Only admins see "Admins only" parts listed at all. */
  adminsOnly?: boolean;
}

/** The parts of the team dashboard, in the order they're being built. Each opens up here as it's ready. */
const PARTS: Part[] = [
  { title: "Listings board", about: "Every paid business and what its listing is waiting on: photos, an owner story, a review, or nothing at all." },
  { title: "Social media planner", about: "Plan posts and reels, keep up with two business features a week, and draft captions for Tessa to approve." },
  { title: "Money", about: "Members paying now, money in this month, and when each free Premium ends. Straight from Stripe.", adminsOnly: true },
  { title: "Tasks and how-tos", about: "Who's doing what, plus the training pack and step-by-step guides in one place." },
];

/**
 * Team home: where team accounts (staff and interns) land, and where admins see what the team
 * sees. It only says what's coming for now; each part becomes a link here once it's built.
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
          This is where the Check Local First team starts its day. Each part below opens up here as it&apos;s built.
        </p>
      </div>

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {parts.map((part) => (
          <li key={part.title} className="bg-white border border-[#dbe0d9] rounded-[16px] p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display font-bold text-[17px] text-[#423926]">{part.title}</h3>
              <span className="font-body text-[12px] text-[#596155] bg-[#f1ede4] rounded-full px-3 py-1 whitespace-nowrap">
                Coming soon
              </span>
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
              Users
            </Link>
            , open their name, and choose Team. Team accounts see only this page, not owners&apos; private details,
            money, or the rest of the admin area.
          </p>
        </div>
      )}
    </div>
  );
}
