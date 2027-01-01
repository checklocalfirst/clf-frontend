import type { Metadata } from "next";
import AuthPage from "@/components/AuthPage";
import PremiumChoiceForm from "./PremiumChoiceForm";

export const metadata: Metadata = {
  title: "Keep Premium or switch to Basic",
  // The link carries a signed token: keep the page out of search results.
  robots: { index: false },
};

/** /premium-choice#t=…&c=premium|basic, from the "free Premium ends soon" email. */
export default function PremiumChoicePage() {
  return (
    <AuthPage>
          <PremiumChoiceForm />
    </AuthPage>
  );
}
