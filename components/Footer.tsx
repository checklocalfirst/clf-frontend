"use client";

import Image from "next/image";
import Link from "next/link";
import RoleAwareLink from "@/components/RoleAwareLink";
import { PRIMARY_BUTTON } from "@/components/membership/sections";
import { useAuth } from "@/lib/auth";
import { CONDITIONS_HREF } from "@/lib/conditions";
import { footerBusinessLinks } from "@/lib/join-now";
import { INSTAGRAM_URL } from "@/lib/site";

const QUIET_LINK = "text-sage-light underline-offset-4 hover:text-cream-warm hover:underline";

const EXPLORE = [
  { label: "Home", href: "/" },
  { label: "Search", href: "/search" },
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

export default function Footer() {
  // "For Businesses" depends on who's signed in: a shopper's "Business Login" and
  // "Dashboard" only bounced them to their own account (lib/join-now.ts).
  const { user } = useAuth();
  const forBusinesses = footerBusinessLinks(user);

  return (
    <footer className="bg-forest-dark px-5 md:px-10 lg:page-x pt-14 md:pt-20 pb-9">
      {/* Logo, links, free account: one row on a wide screen; the free account drops below the
          links on a tablet, and everything stacks on a phone. Signed-in people already have one. */}
      <div className={`grid gap-12 md:grid-cols-[auto_1fr] md:gap-x-16 xl:gap-x-20 ${user ? "" : "xl:grid-cols-[auto_1fr_360px]"}`}>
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

        {!user && (
          <div className="flex flex-col items-start gap-4 md:col-span-2 xl:col-span-1">
            <p className="font-display font-bold text-[20px] text-cream-warm">Save Your Favorites</p>
            <p className="font-body text-[18px] leading-[1.5] text-balance text-sage-light">
              Keep a list of the places you love and the ones you keep meaning to try.
            </p>
            <RoleAwareLink cta="sign-up" className={PRIMARY_BUTTON}>
              Create a free account
            </RoleAwareLink>
          </div>
        )}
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
