"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import BotTrap from "@/components/BotTrap";
import { useAuth } from "@/lib/auth";
import { prepareBotCheck, withBotCheck } from "@/lib/botCheck";
import { CONDITIONS_HREF } from "@/lib/conditions";
import { footerBusinessLinks } from "@/lib/join-now";
import { INSTAGRAM_URL } from "@/lib/site";
import { FEED_PATH, LOCAL_FEED_ON } from "@/lib/feed/posts";

/** The phone footer's newsletter signup, for the "Newsletter" link below it. */
const NEWSLETTER_ID = "newsletter";

const EXPLORE = [
  { label: "Home", href: "/" },
  { label: "Search", href: "/search" },
  ...(LOCAL_FEED_ON ? [{ label: "Local Feed", href: FEED_PATH }] : []),
  { label: "About", href: "/about" },
];

const OTHER = [
  { label: "Who Belongs Here", href: CONDITIONS_HREF },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
];

/* ── Desktop footer column ── */
function NavColumn({
  heading,
  links,
}: {
  heading: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div className="flex flex-col gap-4 w-max">
      <p className="font-display font-bold text-[20px] text-forest-dark/75 uppercase">
        {heading}
      </p>
      <div className="flex flex-col gap-[10px]">
        {links.map(({ label, href }) => (
          <Link
            key={href}
            href={href}
            className="font-display font-bold text-[20px] text-forest-dark uppercase whitespace-nowrap hover:opacity-70 transition-opacity"
          >
            {label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/* ── Mobile footer section ── */
function MobileNavSection({
  heading,
  links,
}: {
  heading: string;
  links: { label: string; href: string }[];
}) {
  return (
    <div className="border-t border-[#3d5142] flex flex-col gap-4 py-7">
      <p className="font-display font-bold text-[16px] text-[#b5c98a] tracking-[2px] uppercase">
        {heading}
      </p>
      {links.map(({ label, href }) => (
        <Link
          key={href}
          href={href}
          className="font-body text-[18px] text-[#faf6e9] hover:opacity-70 transition-opacity"
        >
          {label}
        </Link>
      ))}
    </div>
  );
}

function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [error, setError] = useState("");
  const inputId = useId();

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formElement = e.currentTarget;
    setError("");
    setStatus("loading");
    try {
      await apiFetch("/newsletter", {
        method: "POST",
        body: JSON.stringify(await withBotCheck({ email }, formElement)),
      });
      setStatus("success");
      setEmail("");
    } catch (err) {
      setStatus("idle");
      if (err instanceof ApiError) {
        setError(err.fields.email ?? err.message);
      } else {
        setError("Something went wrong. Please try again.");
      }
    }
  }

  if (status === "success") {
    return (
      <p className="font-body text-[17px] text-[#faf6e9] pb-3">
        You&apos;re subscribed — thanks for joining!
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2 pb-3">
      <BotTrap />
      <div className="border-b border-[#6b7d67] flex items-center justify-between pb-3">
        <label htmlFor={inputId} className="sr-only">
          Email address for the newsletter
        </label>
        <input
          id={inputId}
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          onFocus={() => void prepareBotCheck()}
          placeholder="Email address"
          className="font-body text-[18px] text-[#faf6e9] placeholder:text-[#8c9c81] bg-transparent outline-none flex-1 min-w-0"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          aria-label="Subscribe"
          className="font-display font-bold text-[22px] text-[#faf6e9] ml-2 disabled:opacity-50"
        >
          →
        </button>
      </div>
      {error && (
        <p className="font-body text-[16px] text-red-300">{error}</p>
      )}
    </form>
  );
}

export default function Footer() {
  // "For Businesses" depends on who's signed in: a shopper's "Business Login" and
  // "Dashboard" only bounced them to their own account (lib/join-now.ts).
  const { user } = useAuth();
  const forBusinesses = footerBusinessLinks(user);

  return (
    <footer>
      {/* ── Desktop (md+) ──
          Dark text on the sage: white was 2.5:1 (headings and copyright under 1.7:1).
          Every colour in this footer now meets WCAG AA for its size. */}
      <div className="hidden md:flex flex-col gap-16 bg-[#9ca889] pt-20 pb-10 px-10 lg:page-x">
        <div className="flex flex-wrap items-start justify-between gap-10">
          {/* Brand */}
          <div>
            <Link
              href="/"
              className="font-display font-bold text-[20px] text-forest-dark uppercase whitespace-nowrap"
            >
              Check Local First
            </Link>
          </div>

          {/* Nav columns */}
          <div className="flex gap-10 lg:gap-20 items-start">
            <NavColumn heading="Explore" links={EXPLORE} />
            {forBusinesses.length > 0 && <NavColumn heading="For Businesses" links={forBusinesses} />}
            <NavColumn heading="Other" links={OTHER} />
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-[#41523d] flex flex-wrap items-center justify-between gap-3 pt-6">
          <p className="font-mono text-[20px] text-forest-dark whitespace-nowrap">
            © 2026 Check Local First. All rights reserved.
          </p>
          <a
            href="https://www.yashilaphoto.com/contact/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-[18px] text-forest-dark whitespace-nowrap hover:opacity-70 transition-opacity"
          >
            Thank you to Yashi for all photos
          </a>
        </div>
      </div>

      {/* ── Mobile (< md) ── */}
      <div className="md:hidden bg-[#253022] flex flex-col pt-[52px] pb-9 px-7">
        {/* Newsletter */}
        <div id={NEWSLETTER_ID} className="flex flex-col gap-[14px] pb-9 scroll-mt-[80px]">
          <p className="font-display font-bold text-[20px] text-[#faf6e9] tracking-[0.5px] uppercase">
            Check Local First
          </p>
          <p className="font-body text-[17px] text-[#b7a78c] leading-[1.6]">
            Be the first to know about new local finds, member perks, and what&apos;s opening around town.
          </p>
          <NewsletterForm />
        </div>

        {/* Nav sections */}
        <MobileNavSection heading="Explore" links={EXPLORE} />
        {forBusinesses.length > 0 && <MobileNavSection heading="For Businesses" links={forBusinesses} />}
        <MobileNavSection heading="Other" links={OTHER} />

        {/* Legal */}
        <div className="flex flex-col gap-[10px] pt-7">
          {/* There's no TikTok account to link to yet; add it here when there is. */}
          <p className="font-display font-bold text-[16px] text-[#8c9c81] tracking-[1.6px] uppercase">
            <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className="hover:text-[#faf6e9] transition-colors">
              Instagram
            </a>
            <span aria-hidden="true"> · </span>
            <a href={`#${NEWSLETTER_ID}`} className="hover:text-[#faf6e9] transition-colors">
              Newsletter
            </a>
          </p>
          <p className="font-body text-[16px] text-[#8c9c81]">
            © 2026 Check Local First. All rights reserved.
          </p>
          <a
            href="https://www.yashilaphoto.com/contact/"
            target="_blank"
            rel="noopener noreferrer"
            className="font-body text-[16px] text-[#8c9c81] hover:opacity-70 transition-opacity"
          >
            Thank you to Yashi for all photos
          </a>
        </div>
      </div>
    </footer>
  );
}
