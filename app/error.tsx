"use client";

import { useEffect } from "react";
import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "@/components/membership/sections";

export default function GlobalPageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <Header />
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 bg-cream-warm px-4 text-center">
        <p className="font-display font-bold text-[28px] md:text-[40px] leading-[1.15] text-brown">Something went wrong.</p>
        <p className="font-body text-[19px] md:text-[22px] leading-[1.5] text-brown">
          We hit an unexpected error loading this page. Please try again.
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-4">
          <button
            type="button"
            onClick={reset}
            className={`${PRIMARY_BUTTON} cursor-pointer`}
          >
            Try Again
          </button>
          <Link
            href="/"
            className={SECONDARY_BUTTON}
          >
            Go Home
          </Link>
        </div>
      </div>
      <Footer />
    </>
  );
}
