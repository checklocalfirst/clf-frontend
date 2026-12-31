import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import { ibmPlexSans } from "@/lib/plexSans";
import { loginHref, safeNextPath } from "@/lib/safeRedirect";
import BusinessSignupFlow from "./_business/BusinessSignupFlow";
import MemberSignup from "./_member/MemberSignup";
import "@/components/listing/signup-look.css";

export const metadata: Metadata = {
  title: "Sign up",
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (value: string | string[] | undefined): string | null =>
  typeof value === "string" ? value : null;

/**
 * /signup is the member signup; /signup?type=business is the step-by-step business signup
 * (PLAN §10.1). The choice is made here on the server, so each loads only its own code.
 */
export default async function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const business = one(params.type) === "business";
  // The page to return to after signing up or logging in (e.g. the listing whose Save sent them).
  const next = safeNextPath(one(params.next));

  return (
    // The business steps share their look with the listing wizard they lead into (DashboardShell).
    <div className={business ? `signup-look ${ibmPlexSans.variable} flex-1 flex flex-col` : "contents"}>
      <Header />
      <main className={`${business ? "bg-[#faf8f5]" : "bg-[#faf6e9]"} min-h-[calc(100vh-96px)] flex flex-col items-center py-8 px-4 md:py-14`}>
        {business ? (
          <div className="bg-white border border-[#dbe0d9] rounded-[20px] px-5 py-7 sm:p-12 w-full max-w-[900px]">
            <BusinessSignupFlow redirectStatus={one(params.redirect_status)} next={next} />
          </div>
        ) : (
          <div className="bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-8 md:p-12 flex flex-col gap-5 w-full max-w-[520px]">
            <Link href="/" className="font-body text-[13px] text-[#596155] hover:text-[#423926] transition-colors">
              ← Back to home
            </Link>
            <h1 className="font-display font-bold text-[32px] text-[#423926] leading-none">CREATE YOUR ACCOUNT</h1>
            <p className="font-body text-[14px] text-[#596155]">Join the Check Local First community.</p>
            <MemberSignup next={next} />
            <p className="font-body text-[13px] text-[#596155]">
              Already have an account?{" "}
              <Link href={loginHref({ next })} className="text-[#2c4a34] underline hover:text-[#253022] transition-colors">
                Log in
              </Link>
            </p>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
