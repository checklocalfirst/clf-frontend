import type { Metadata } from "next";
import ManageVisit from "@/components/visit/ManageVisit";

export const metadata: Metadata = {
  title: "Your visit",
  // The link carries a private token: keep the page out of search results.
  robots: { index: false },
};

export default function ManageVisitPage() {
  return <ManageVisit />;
}
