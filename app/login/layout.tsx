import type { Metadata } from "next";
import type { ReactNode } from "react";

// The page itself is a client component, which can't export metadata, so its tab title lives here.
export const metadata: Metadata = {
  title: "Log in",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
