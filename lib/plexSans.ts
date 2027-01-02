import { IBM_Plex_Sans } from "next/font/google";

/** The font of the whole site (app/layout.tsx), chosen for being easy to read. */
export const ibmPlexSans = IBM_Plex_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-ibm-plex-sans",
});
