import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { PRIMARY_BUTTON } from "@/components/membership/sections";

export default function BusinessNotFound() {
  return (
    <>
      <Header />

      <main className="bg-cream-warm min-h-[calc(100vh-96px)] flex flex-col items-center justify-center gap-4 py-20 px-4 text-center">
        <h1 className="font-display font-bold text-[34px] md:text-[56px] leading-[1.1] tracking-[-1px] text-balance text-brown">
          Business Not Found
        </h1>
        <p className="font-body text-[19px] md:text-[22px] leading-[1.5] text-balance text-brown max-w-[640px]">
          We couldn&apos;t find a business at this address — it may have been removed or the link is incorrect.
        </p>
        <Link
          href="/search"
          className={`${PRIMARY_BUTTON} mt-3`}
        >
          Browse Businesses
        </Link>
      </main>

      <Footer />
    </>
  );
}
