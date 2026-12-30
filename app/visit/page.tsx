import type { Metadata } from "next";
import BookVisit from "@/components/visit/BookVisit";

export const metadata: Metadata = {
  title: "Sit down with us",
  description: "Book time with someone from the Check Local First team. We'll answer your questions, or take the photos and put your listing together for you.",
};

/** Owners book someone from the team. Public, no login. */
export default function VisitPage() {
  return <BookVisit />;
}
