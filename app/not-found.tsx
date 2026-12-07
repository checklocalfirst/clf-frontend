import type { Metadata } from "next";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

// The layout's template adds the site name: "Page not found — Check Local First".
export const metadata: Metadata = { title: "Page not found" };

/**
 * Uses every font face the root layout preloads: mono, display regular and bold, body
 * regular (header and footer) and italic. On a 404, Next adds those preloads only once the
 * page has loaded, and Chromium warns in the console about any the page doesn't use.
 */
export default function NotFound() {
  return (
    <>
      <Header />

      <main className="bg-[#faf6e9] min-h-[calc(100vh-96px)] flex flex-col items-center justify-center gap-4 py-20 px-4 text-center">
        <p className="font-mono text-[15px] text-tan-ink uppercase tracking-[3px]">404</p>
        <h1 className="font-display font-bold text-[32px] text-[#423926]">
          Page Not Found
        </h1>
        <div className="flex flex-col gap-1 max-w-[420px]">
          <p className="font-display text-[16px] text-[#423926] leading-relaxed">
            We couldn&apos;t find the page you&apos;re looking for.
          </p>
          <p className="font-body italic text-[14px] text-[#596155]">It may have been moved, or the link is incorrect.</p>
        </div>
        <Link
          href="/"
          className="bg-[#2c4a34] rounded-[8px] px-8 py-[14px] font-display font-bold text-[16px] text-white uppercase hover:bg-[#253022] transition-colors"
        >
          Back to Home
        </Link>
      </main>

      <Footer />
    </>
  );
}
