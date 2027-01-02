"use client";

import Image from "next/image";
import Link from "next/link";
import { useId, useState } from "react";
import { apiFetch, ApiError } from "@/lib/api";
import BotTrap from "@/components/BotTrap";
import { useAuth } from "@/lib/auth";
import { prepareBotCheck, withBotCheck } from "@/lib/botCheck";
import { CONDITIONS_HREF } from "@/lib/conditions";
import { FEED_PATH, LOCAL_FEED_ON } from "@/lib/feed/posts";
import { footerBusinessLinks } from "@/lib/join-now";
import { INSTAGRAM_URL } from "@/lib/site";

const QUIET_LINK = "text-sage-light underline-offset-4 hover:text-cream-warm hover:underline";

const EXPLORE = [
  { label: "Home", href: "/" },
  { label: "Search", href: "/search" },
  ...(LOCAL_FEED_ON ? [{ label: "Local Feed", href: FEED_PATH }] : []),
  { label: "About", href: "/about" },
];

const GOOD_TO_KNOW = [
  { label: "Who Belongs Here", href: CONDITIONS_HREF },
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms of Service", href: "/terms" },
];

function NavColumn({ heading, links }: { heading: string; links: { label: string; href: string }[] }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="font-display font-bold text-[20px] text-cream-warm">{heading}</p>
      <ul className="flex flex-col gap-3">
        {links.map(({ label, href }) => (
          <li key={href}>
            <Link href={href} className={`font-body text-[18px] ${QUIET_LINK}`}>
              {label}
            </Link>
          </li>
        ))}
      </ul>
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
      <p className="font-body text-[18px] text-cream-warm">
        You&apos;re subscribed — thanks for joining!
      </p>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <BotTrap />
      <div className="flex items-center rounded-full bg-cream-warm p-1.5 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-cream-warm">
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
          className="min-w-0 flex-1 bg-transparent pl-4 pr-2 font-body text-[18px] text-brown placeholder:text-forest-body outline-none"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="shrink-0 rounded-full bg-terracotta-ink px-5 py-2.5 font-display font-bold text-[18px] text-white transition-colors hover:bg-terracotta-hover disabled:opacity-60"
        >
          Sign up
        </button>
      </div>
      {error && <p role="alert" className="font-body text-[16px] text-red-300">{error}</p>}
    </form>
  );
}

export default function Footer() {
  // "For Businesses" depends on who's signed in: a shopper's "Business Login" and
  // "Dashboard" only bounced them to their own account (lib/join-now.ts).
  const { user } = useAuth();
  const forBusinesses = footerBusinessLinks(user);

  return (
    <footer className="bg-forest-dark px-5 md:px-10 lg:page-x pt-14 md:pt-20 pb-9">
      {/* Logo, links, newsletter: one row on a wide screen; the newsletter drops below the
          links on a tablet, and everything stacks on a phone. */}
      <div className="grid gap-12 md:grid-cols-[auto_1fr] md:gap-x-16 xl:grid-cols-[auto_1fr_360px] xl:gap-x-20">
        <div className="flex flex-col items-start gap-5">
          <Link href="/" className="transition-opacity hover:opacity-80">
            <Image src="/clfheadlogo.png" alt="Check Local First" width={1010} height={712} sizes="200px" className="h-auto w-[170px] md:w-[200px]" />
          </Link>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Check Local First on Instagram" className={`font-body text-[18px] ${QUIET_LINK}`}>
            @checklocalfirstreno
          </a>
        </div>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:flex md:justify-evenly">
          <NavColumn heading="Explore" links={EXPLORE} />
          {forBusinesses.length > 0 && <NavColumn heading="For Businesses" links={forBusinesses} />}
          <NavColumn heading="Good to Know" links={GOOD_TO_KNOW} />
        </div>

        <div className="flex flex-col gap-4 md:col-span-2 md:max-w-[520px] xl:col-span-1">
          <p className="font-display font-bold text-[20px] text-cream-warm">Hear About It First</p>
          <p className="font-body text-[18px] leading-[1.5] text-balance text-sage-light">
            New local finds, member perks and what&apos;s opening around town.
          </p>
          <NewsletterForm />
        </div>
      </div>

      <div className="mt-12 md:mt-16 flex flex-col gap-2 border-t border-forest-mid pt-7 font-body text-[16px] md:flex-row md:flex-wrap md:justify-between md:text-[17px]">
        <p className="text-sage-light">© 2027 Check Local First. All rights reserved.</p>
        <a href="https://www.yashilaphoto.com/contact/" target="_blank" rel="noopener noreferrer" className={QUIET_LINK}>
          Thank you to Yashi for all photos
        </a>
      </div>
    </footer>
  );
}
