import type { ReactNode } from "react";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import "@/components/listing/signup-look.css";

/** The one main button on a log-in, sign-up or password page. */
export const submitCls =
  "w-full min-h-[56px] flex items-center justify-center rounded-full bg-forest px-6 font-display font-bold text-[18px] text-white text-center hover:bg-forest-dark transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

export const authHeadingCls = "font-display font-bold text-[30px] md:text-[40px] leading-[1.15] tracking-[-0.5px] text-balance text-brown";

/** A short form on its own in a white box: log in, shopper sign-up, passwords and the plan choice. */
export default function AuthPage({ children }: { children: ReactNode }) {
  return (
    <>
      <Header />
      <main className="signup-look bg-cream-warm min-h-[calc(100vh-96px)] flex flex-col items-center justify-center px-4 py-8 md:py-14">
        <div className="flex w-full max-w-[600px] flex-col gap-6 rounded-[20px] border border-border bg-white px-5 py-8 sm:p-12">{children}</div>
      </main>
      <Footer />
    </>
  );
}
