import type { Metadata } from "next";
import { IBM_Plex_Mono } from "next/font/google";
import { AuthProvider } from "@/lib/auth";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import ScrollToTop from "@/components/ScrollToTop";
import SpeedInsights from "@/components/SpeedInsights";
import VisitCounter from "@/components/VisitCounter";
import { ibmPlexSans } from "@/lib/plexSans";
import { getSiteUrl } from "@/lib/site";
import TestSiteBar from "@/components/testsite/TestSiteBar";
import "./globals.css";

// The typewriter accent (`font-mono`). Few pages use it, so none wait for it.
const ibmPlexMono = IBM_Plex_Mono({
  weight: ["400"],
  subsets: ["latin"],
  variable: "--font-ibm-plex-mono",
  preload: false,
});

const defaultTitle = "Check Local First — Reno's Local Business Directory";
const defaultDescription =
  "Discover and support independently owned businesses in Reno, NV. Shop local, stay local.";

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: defaultTitle,
    template: "%s — Check Local First",
  },
  description: defaultDescription,
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    type: "website",
    siteName: "Check Local First",
    title: defaultTitle,
    description: defaultDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: defaultTitle,
    description: defaultDescription,
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-cream-warm">
        <ScrollToTop />
        <VisitCounter />
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
          {/* TEST SITE ONLY (branch `staging`): never merge into main. */}
          {process.env.VERCEL_ENV !== "production" && <TestSiteBar />}
        </AuthProvider>
        {/* Live site only: previews and local builds have no /_vercel script to load. */}
        {process.env.VERCEL_ENV === "production" && <SpeedInsights />}
      </body>
    </html>
  );
}
