import type { Metadata } from "next";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import {
  COMMUNITY,
  CONDITIONS,
  CONDITIONS_HREF,
  CONDITIONS_INTRO,
  CONDITIONS_TITLE,
  CONFIRMATION,
  EXAMPLES,
  type Fit,
} from "@/lib/conditions";
import { ibmPlexSans } from "@/lib/plexSans";
import "@/components/listing/signup-look.css";

export const metadata: Metadata = {
  title: CONDITIONS_TITLE,
  description: "The four conditions every business on Check Local First meets.",
  alternates: { canonical: CONDITIONS_HREF },
};

const FIT_STYLES: Record<Fit, string> = {
  Yes: "bg-[#e3ebe0] text-[#2c4a34]",
  No: "bg-[#f3e4dc] text-[#7a3a1d]",
  "Ask us": "bg-[#faf0d2] text-[#5f4a12]",
};

const cardCls = "bg-white border border-[#dbe0d9] rounded-[20px] px-5 py-7 sm:p-10 flex flex-col gap-5";
const headingCls = "font-display font-bold text-[24px] leading-[1.25] text-[#423926]";
const textCls = "font-body text-[14px] leading-[1.65] text-[#423926]";

/** "Who Belongs on Check Local First": what owners read before they confirm. Words: lib/conditions.ts. */
export default function WhoBelongsPage() {
  return (
    <div className={`signup-look ${ibmPlexSans.variable} flex-1 flex flex-col`}>
      <Header />
      <main className="bg-[#faf8f5] flex-1 px-4 py-8 md:py-14">
        <div className="mx-auto flex w-full max-w-[900px] flex-col gap-6">
          <header className="flex flex-col gap-4 py-2 sm:px-10">
            <h1 className="font-display font-bold text-[32px] md:text-[40px] leading-[1.15] text-[#2c4a34]">{CONDITIONS_TITLE}</h1>
            <p className="font-body text-[16px] leading-[1.6] text-[#423926]">{CONDITIONS_INTRO}</p>
          </header>

          <section aria-labelledby="conditions" className={cardCls}>
            <h2 id="conditions" className={headingCls}>The four conditions</h2>
            <p className={textCls}>Your business belongs here when all four are true.</p>
            <ol className="flex flex-col gap-6">
              {CONDITIONS.map(({ title, body }, i) => (
                <li key={title} className="flex gap-4">
                  <span
                    aria-hidden="true"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2c4a34] font-display font-bold text-[14px] text-white"
                  >
                    {i + 1}
                  </span>
                  <div className="flex flex-col gap-1 pt-1">
                    <h3 className="font-display font-bold text-[15px] text-[#423926]">{title}</h3>
                    <p className={textCls}>{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section aria-labelledby="community" className={cardCls}>
            <h2 id="community" className={headingCls}>Your community</h2>
            <p className={textCls}>{COMMUNITY}</p>
          </section>

          <section aria-labelledby="examples" className={cardCls}>
            <h2 id="examples" className={headingCls}>How this works for different businesses</h2>
            <ul className="flex flex-col">
              {EXAMPLES.map(({ business, fit, why }) => (
                <li key={business} className="flex items-start gap-4 border-t border-[#e6e9e3] py-4 first:border-t-0 first:pt-0 last:pb-0">
                  <span
                    className={`w-[76px] shrink-0 rounded-full py-1 text-center font-body font-semibold text-[13px] ${FIT_STYLES[fit]}`}
                  >
                    {fit}
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="font-body font-semibold text-[14px] text-[#423926]">{business}</p>
                    <p className="font-body text-[13px] text-[#596155]">{why}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="confirmation" className={`${cardCls} !bg-[#f0f5ee] !border-[#9ca889]`}>
            <h2 id="confirmation" className={headingCls}>Your confirmation</h2>
            <p className={textCls}>{CONFIRMATION}</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
