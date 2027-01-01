import type { Metadata } from "next";
import Link from "next/link";
import AuthPage, { authHeadingCls } from "@/components/AuthPage";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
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

  if (!business) {
    return (
      <AuthPage>
        <h1 className={authHeadingCls}>Create Your Account</h1>
        <p className="font-body text-[16px] text-brown">Join the Check Local First community.</p>
        <MemberSignup next={next} />
        <p className="font-body text-[13px] text-[#596155]">
          Already have an account?{" "}
          <Link href={loginHref({ next })} className="text-[#2c4a34] underline hover:text-[#253022] transition-colors">
            Log in
          </Link>
        </p>
      </AuthPage>
    );
  }

  return (
    <>
      <Header />
      {/* The business steps share their look with the listing wizard they lead into (DashboardShell). */}
      <main className="signup-look bg-cream-warm min-h-[calc(100vh-96px)] flex flex-col items-center py-8 px-4 md:py-14">
        <div className="bg-white border border-border rounded-[20px] px-5 py-7 sm:p-12 w-full max-w-[900px]">
          <BusinessSignupFlow redirectStatus={one(params.redirect_status)} next={next} />
        </div>
      </main>
      <Footer />
    </>
  );
}
