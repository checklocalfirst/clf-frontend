import type { Metadata } from "next";
import type { ReactNode } from "react";

/**
 * Only here for the tab title of a listing that doesn't exist: when the page calls
 * notFound(), Next shows ./not-found.tsx with this layout's metadata, not the page's.
 * Found listings replace it with their own name (generateMetadata in ./page.tsx).
 */
export const metadata: Metadata = { title: "Business not found" };

export default function ListingLayout({ children }: { children: ReactNode }) {
  return children;
}
