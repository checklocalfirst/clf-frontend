import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { PRIMARY_BUTTON } from "@/components/membership/sections";

// The layout's template adds the site name: "Page not found — Check Local First".
export const metadata: Metadata = { title: "Page not found" };

/** Any address with no page. */
export default function NotFound() {
  return (
    <>
      <Header />

      <main className="bg-cream-warm min-h-[calc(100vh-96px)] flex flex-col items-center justify-center gap-4 py-20 px-4 text-center">
        <p className="font-mono text-[18px] text-tan-ink tracking-[3px]">404</p>
        <h1 className="font-display font-bold text-[34px] md:text-[56px] leading-[1.1] tracking-[-1px] text-balance text-brown">
          Page Not Found
        </h1>
        <p className="max-w-[640px] font-body text-[19px] md:text-[22px] leading-[1.5] text-balance text-brown">
          We couldn&apos;t find the page you&apos;re looking for. It may have been moved, or the link is incorrect.
        </p>
        <Link
          href="/"
          className={`${PRIMARY_BUTTON} mt-3`}
        >
          Back to Home
        </Link>
      </main>

      <Footer />
    </>
  );
}
