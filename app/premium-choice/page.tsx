import type { Metadata } from "next";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import PremiumChoiceForm from "./PremiumChoiceForm";

export const metadata: Metadata = {
  title: "Keep Premium or switch to Basic",
  // The link carries a signed token: keep the page out of search results.
  robots: { index: false },
};

/** /premium-choice#t=…&c=premium|basic, from the "free Premium ends soon" email. */
export default function PremiumChoicePage() {
  return (
    <>
      <Header />
      <main className="bg-[#faf6e9] min-h-[calc(100vh-96px)] flex flex-col items-center justify-center py-8 px-4 md:py-14">
        <div className="bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-8 md:p-12 flex flex-col gap-6 w-full max-w-[520px]">
          <PremiumChoiceForm />
        </div>
      </main>
      <Footer />
    </>
  );
}
