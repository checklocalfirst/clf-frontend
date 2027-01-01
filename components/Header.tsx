"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect, useId, useRef } from "react";
import { useDropdownDismiss } from "@/lib/a11y/useDropdownDismiss";
import { useModalFocus } from "@/lib/a11y/useModalFocus";
import { FEED_PATH, LOCAL_FEED_ON } from "@/lib/feed/posts";
import { useAuth, accountHomeFor, accountLinks, type AccountType } from "@/lib/auth";

// Rendered before the Membership dropdown, which always comes last.
const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Search", href: "/search" },
  ...(LOCAL_FEED_ON ? [{ label: "Local Feed", href: FEED_PATH }] : []),
];

const MEMBERSHIP_LINKS = [
  { label: "Locals", href: "/membership/locals" },
  { label: "Businesses", href: "/membership/businesses" },
];

// Short label for the always-visible header link to the signed-in person's home.
const HOME_LINK_LABEL: Record<AccountType, string> = {
  admin: "Dashboard",
  business: "Dashboard",
  team: "Dashboard",
  user: "My Account",
};

/** Where "Skip to main content" lands: just after the header, on every page that has one. */
export const MAIN_CONTENT_ID = "main-content";

function AccountIcon({ color = "white", size = 16 }: { color?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="5.5" r="2.75" stroke={color} strokeWidth="1.4" />
      <path
        d="M2.5 14c0-3 2.5-5 5.5-5s5.5 2 5.5 5"
        stroke={color}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      className={`transition-transform flex-shrink-0 ${open ? "rotate-180" : ""}`}
      aria-hidden="true"
    >
      <path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function Header() {
  const pathname = usePathname();
  const { user, loading, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [membershipMenuOpen, setMembershipMenuOpen] = useState(false);
  const [mobileMembershipOpen, setMobileMembershipOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const accountButtonRef = useRef<HTMLButtonElement>(null);
  const membershipMenuRef = useRef<HTMLDivElement>(null);
  const membershipButtonRef = useRef<HTMLButtonElement>(null);
  const mobileMenuRef = useRef<HTMLDivElement>(null);
  const ids = { membership: useId(), account: useId(), mobileMenu: useId() };

  const membershipActive = pathname.startsWith("/membership");

  // Close on route change — adjusted during render rather than in an effect,
  // so the reset lands in the same commit as the navigation instead of one tick later.
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMenuOpen(false);
    setAccountMenuOpen(false);
    setMembershipMenuOpen(false);
  }

  // The desktop dropdowns close on an outside click, on Escape, and when focus leaves them.
  useDropdownDismiss(accountMenuRef, {
    open: accountMenuOpen,
    onClose: () => setAccountMenuOpen(false),
    trigger: accountButtonRef,
  });
  useDropdownDismiss(membershipMenuRef, {
    open: membershipMenuOpen,
    onClose: () => setMembershipMenuOpen(false),
    trigger: membershipButtonRef,
  });

  // The phone menu covers the page, so it behaves as a modal dialog: focus moves in and
  // stays in, Escape closes it, and focus returns to the menu button afterwards.
  useModalFocus(mobileMenuRef, { open: menuOpen, onClose: () => setMenuOpen(false) });

  // Lock body scroll while menu is open
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  // Collapse the mobile membership accordion whenever the full-screen menu closes
  const [prevMenuOpen, setPrevMenuOpen] = useState(menuOpen);
  if (menuOpen !== prevMenuOpen) {
    setPrevMenuOpen(menuOpen);
    if (!menuOpen) setMobileMembershipOpen(false);
  }

  return (
    <>
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:bg-[#253022] focus:text-[#faf6e9] focus:font-display focus:font-bold focus:text-[14px] focus:uppercase focus:px-4 focus:py-3 focus:rounded-[8px]"
      >
        Skip to main content
      </a>
      <header className="sticky top-0 z-50 md:relative">
        {/* ── Desktop (md+) ── */}
        <div className="hidden md:flex items-center justify-between h-24 pl-8 lg:pl-16 pr-6 lg:pr-10 bg-[#faf6e9] border-b border-[#dbe0d9]">
          <Link href="/" className="flex-shrink-0 w-[62px] h-[70px]">
            <Image src="/clfblacklogo.png" alt="Check Local First" width={62} height={70} priority className="w-full h-full object-contain" />
          </Link>

          <div className="flex items-center gap-4 lg:gap-6">
            <nav className="flex items-center gap-4 lg:gap-5">
              {NAV_LINKS.map(({ label, href }) => (
                <Link
                  key={href}
                  href={href}
                  className={`font-display font-bold text-[15px] lg:text-[20px] uppercase whitespace-nowrap transition-colors ${
                    pathname === href ? "text-[#253022]" : "text-[#596155] hover:text-[#253022]"
                  }`}
                >
                  {label}
                </Link>
              ))}

              <div className="relative flex-shrink-0" ref={membershipMenuRef}>
                <button
                  ref={membershipButtonRef}
                  type="button"
                  onClick={() => setMembershipMenuOpen((o) => !o)}
                  aria-expanded={membershipMenuOpen}
                  aria-controls={ids.membership}
                  className={`font-display font-bold text-[15px] lg:text-[20px] uppercase whitespace-nowrap transition-colors flex items-center gap-1 cursor-pointer ${
                    membershipActive ? "text-[#253022]" : "text-[#596155] hover:text-[#253022]"
                  }`}
                >
                  Membership
                  <ChevronIcon open={membershipMenuOpen} />
                </button>

                {membershipMenuOpen && (
                  <div id={ids.membership} className="absolute left-0 top-[calc(100%+8px)] w-[200px] bg-white border border-[#dbe0d9] rounded-[12px] shadow-lg py-2 flex flex-col z-50">
                    {MEMBERSHIP_LINKS.map(({ label, href }) => (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMembershipMenuOpen(false)}
                        className="font-display font-bold text-[13px] text-[#253022] uppercase px-4 py-3 hover:bg-[#faf6e9] transition-colors"
                      >
                        {label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

            </nav>

            {!loading && (
              user ? (
                <div className="flex items-center gap-5 flex-shrink-0">
                  <Link
                    href={accountHomeFor(user.accountType)}
                    className={`font-display font-bold text-[15px] lg:text-[20px] uppercase whitespace-nowrap transition-colors ${
                      pathname.startsWith(accountHomeFor(user.accountType))
                        ? "text-[#253022]"
                        : "text-[#596155] hover:text-[#253022]"
                    }`}
                  >
                    {HOME_LINK_LABEL[user.accountType]}
                  </Link>
                  <div className="relative flex-shrink-0" ref={accountMenuRef}>
                    <button
                      ref={accountButtonRef}
                      type="button"
                      onClick={() => setAccountMenuOpen((o) => !o)}
                      aria-label="My account"
                      aria-expanded={accountMenuOpen}
                      aria-controls={ids.account}
                      className="bg-[#2c4a34] w-10 h-10 rounded-full flex items-center justify-center hover:bg-[#253022] transition-colors cursor-pointer"
                    >
                      <AccountIcon />
                    </button>

                    {accountMenuOpen && (
                      <div id={ids.account} className="absolute right-0 top-[calc(100%+8px)] w-[220px] bg-white border border-[#dbe0d9] rounded-[12px] shadow-lg py-2 flex flex-col z-50">
                        {accountLinks(user).map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            onClick={() => setAccountMenuOpen(false)}
                            className="font-display font-bold text-[13px] text-[#253022] uppercase px-4 py-3 hover:bg-[#faf6e9] transition-colors"
                          >
                            {link.label}
                          </Link>
                        ))}
                        <div className="h-px bg-[#dbe0d9] mx-4" />
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            logout();
                          }}
                          className="font-display font-bold text-[13px] text-[#596155] uppercase px-4 py-3 text-left hover:bg-[#faf6e9] transition-colors cursor-pointer"
                        >
                          Log Out
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-3 flex-shrink-0">
                  <Link
                    href="/signup"
                    className="border-2 border-[#2c4a34] text-[#2c4a34] font-display font-bold text-[15px] lg:text-[20px] uppercase px-4 lg:px-6 py-[8px] rounded-[6px] whitespace-nowrap hover:bg-[#2c4a34] hover:text-white transition-colors"
                  >
                    Sign Up
                  </Link>
                  <Link
                    href="/login"
                    className="bg-[#2c4a34] text-white font-display font-bold text-[15px] lg:text-[20px] uppercase px-4 lg:px-6 py-[10px] rounded-[6px] whitespace-nowrap hover:bg-[#253022] transition-colors"
                  >
                    Log In
                  </Link>
                </div>
              )
            )}
          </div>
        </div>

        {/* ── Mobile bar (< md) ── */}
        <div className="md:hidden flex items-center justify-between h-[66px] px-5 bg-[#faf6e9] border-b border-[#d9d4cc]">
          {/* Logo + menu toggle — logo stays top-left, hamburger sits to its right */}
          <div className="flex items-center gap-4">
            <Link href="/" className="w-[38px] h-[43px] flex-shrink-0">
              <Image src="/clfblacklogo.png" alt="Check Local First" width={38} height={43} priority className="w-full h-full object-contain" />
            </Link>

            {/* The open menu covers this button and has its own close button. */}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Menu"
              aria-expanded={menuOpen}
              aria-controls={ids.mobileMenu}
              className="flex flex-col gap-[5px] items-center justify-center w-6 h-6 flex-shrink-0 cursor-pointer"
            >
              <span className="bg-[#151814] block h-[1.5px] w-5" />
              <span className="bg-[#151814] block h-[1.5px] w-5" />
              <span className="bg-[#151814] block h-[1.5px] w-3" />
            </button>
          </div>

          {/* Right icons */}
          <div className="flex items-center gap-4 flex-shrink-0">
            <Link href="/search" aria-label="Search">
              <svg width="17" height="17" viewBox="0 0 17 17" fill="none" aria-hidden="true">
                <circle cx="7" cy="7" r="5.5" stroke="#151814" strokeWidth="1.4" />
                <path d="M11 11L15.5 15.5" stroke="#151814" strokeWidth="1.4" strokeLinecap="round" />
              </svg>
            </Link>
            <Link
              href={user ? accountHomeFor(user.accountType) : "/login"}
              aria-label={user ? HOME_LINK_LABEL[user.accountType] : "Log in"}
            >
              <AccountIcon color="#151814" size={17} />
            </Link>
          </div>
        </div>
      </header>
      {/* Not focusable by Tab; the skip link above moves focus here. */}
      <div id={MAIN_CONTENT_ID} tabIndex={-1} className="scroll-mt-[66px] md:scroll-mt-0 outline-none" />

      {/* ── Full-screen mobile menu ── */}
      {menuOpen && (
        <div
          ref={mobileMenuRef}
          id={ids.mobileMenu}
          role="dialog"
          aria-modal="true"
          aria-label="Menu"
          className="md:hidden fixed inset-0 z-[60] bg-[#253022] flex flex-col"
        >
          {/* Top bar — mirrors mobile header height */}
          <div className="flex items-center justify-between h-[66px] px-5 border-b border-[rgba(250,246,233,0.12)] flex-shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Close menu"
              className="flex items-center justify-center w-6 h-6 cursor-pointer"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M1 1L17 17M17 1L1 17" stroke="#faf6e9" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>

            <Link href="/" onClick={() => setMenuOpen(false)} className="w-[38px] h-[43px]">
              <Image src="/clfblacklogo.png" alt="Check Local First" width={38} height={43} className="w-full h-full object-contain" />
            </Link>

            {/* Spacer to balance the X button */}
            <div className="w-6" />
          </div>

          {/* Links and buttons scroll as one, so on a short phone the buttons move down
              instead of covering the open Membership links. */}
          <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
            <nav className="flex flex-col px-8 pt-4 gap-1 flex-shrink-0">
              {NAV_LINKS.map(({ label, href }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setMenuOpen(false)}
                  className={`font-display font-bold text-[32px] uppercase leading-tight py-3 border-b border-[rgba(250,246,233,0.10)] transition-opacity ${
                    pathname === href ? "text-[#faf6e9]" : "text-[rgba(250,246,233,0.55)] hover:text-[#faf6e9]"
                  }`}
                >
                  {label}
                </Link>
              ))}

              <div className="flex flex-col border-b border-[rgba(250,246,233,0.10)]">
                <button
                  type="button"
                  onClick={() => setMobileMembershipOpen((o) => !o)}
                  aria-expanded={mobileMembershipOpen}
                  className={`flex items-center justify-between gap-3 font-display font-bold text-[32px] uppercase leading-tight py-3 transition-opacity cursor-pointer ${
                    membershipActive ? "text-[#faf6e9]" : "text-[rgba(250,246,233,0.55)] hover:text-[#faf6e9]"
                  }`}
                >
                  Membership
                  <ChevronIcon open={mobileMembershipOpen} />
                </button>

                {mobileMembershipOpen && (
                  <div className="flex flex-col gap-1 pb-4 pl-2">
                    {MEMBERSHIP_LINKS.map(({ label, href }) => (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMenuOpen(false)}
                        className="font-display font-bold text-[22px] uppercase text-[rgba(250,246,233,0.7)] hover:text-[#faf6e9] transition-opacity py-2"
                      >
                        {label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>

            </nav>

            {/* Bottom CTAs */}
            <div className="mt-auto px-8 pt-5 pb-8 flex flex-col gap-3 flex-shrink-0">
              {user ? (
                <>
                  {accountLinks(user).map((link, i, links) => (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      className="w-full bg-[#9ca889] text-[#253022] font-display font-bold text-[15px] uppercase text-center py-4 rounded-[8px] hover:opacity-90 transition-opacity"
                    >
                      {/* One dashboard keeps the short label; two need their full names. */}
                      {links.length === 1 ? HOME_LINK_LABEL[user.accountType] : link.label}
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full border border-[rgba(250,246,233,0.3)] text-[#faf6e9] font-display font-bold text-[15px] uppercase text-center py-4 rounded-[8px] hover:border-[rgba(250,246,233,0.6)] transition-colors cursor-pointer"
                  >
                    Log Out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/signup"
                    onClick={() => setMenuOpen(false)}
                    className="w-full bg-[#9ca889] text-[#253022] font-display font-bold text-[15px] uppercase text-center py-4 rounded-[8px] hover:opacity-90 transition-opacity"
                  >
                    Sign Up
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className="w-full border border-[rgba(250,246,233,0.3)] text-[#faf6e9] font-display font-bold text-[15px] uppercase text-center py-4 rounded-[8px] hover:border-[rgba(250,246,233,0.6)] transition-colors"
                  >
                    Log In
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
