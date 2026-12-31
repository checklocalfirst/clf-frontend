import { IBM_Plex_Sans } from "next/font/google";

/** The plain sister of the site's IBM Plex Mono, for the admin area and sign-up. */
export const ibmPlexSans = IBM_Plex_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-ibm-plex-sans",
});
