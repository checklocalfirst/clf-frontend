import type { Metadata } from "next";
import Image from "next/image";
import { ibmPlexSans } from "@/lib/plexSans";
import PilotSurvey from "./PilotSurvey";
import "./survey.css";

export const metadata: Metadata = {
  title: "Help me make this better",
  // Each link carries a signed token: keep the page out of search results.
  robots: { index: false },
};

/** /pilot-survey#t=…, from Tessa's feedback email to the pilot businesses. No sign-in. */
export default function PilotSurveyPage() {
  return (
    <div className={`pilot-survey ${ibmPlexSans.variable}`}>
      <header>
        <Image src="/clfblacklogo.png" alt="Check Local First" width={62} height={70} priority />
      </header>
      <main>
        <PilotSurvey />
      </main>
    </div>
  );
}
