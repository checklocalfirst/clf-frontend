import type { Metadata } from "next";
import Link from "next/link";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import OldEmailLinkGate from "./OldEmailLinkGate";
import ResetPasswordForm from "./ResetPasswordForm";

export const metadata: Metadata = {
  title: "Reset your password",
  // The link carries a one-time token: keep the page out of search results.
  robots: { index: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** /reset-password?token_hash=… from the email's link, or /reset-password to type the code. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: SearchParams }) {
  const { token_hash } = await searchParams;
  const tokenHash = typeof token_hash === "string" && token_hash ? token_hash : null;

  return (
    <>
      <Header />
      <main className="bg-[#faf6e9] min-h-[calc(100vh-96px)] flex flex-col items-center justify-center py-8 px-4 md:py-14">
        <div className="bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-8 md:p-12 flex flex-col gap-6 w-full max-w-[480px]">
          {/* A link from an email the old site sent can't work any more: it says so instead. */}
          <OldEmailLinkGate>
            <div className="flex flex-col items-center gap-3 text-center">
              <h1 className="font-display font-bold text-[32px] text-[#423926] leading-none">Choose a new password</h1>
              <p className="font-body text-[14px] text-[#596155]">
                {tokenHash
                  ? "Pick a new password for your account."
                  : "Enter the email you sign in with, the code from your reset email, and a new password."}
              </p>
            </div>
            <ResetPasswordForm tokenHash={tokenHash} />
            <p className="font-body text-[13px] text-[#596155] text-center">
              {tokenHash ? (
                <>
                  Link not working?{" "}
                  <Link href="/reset-password" className="text-[#2c4a34] underline">
                    Use the code from the email
                  </Link>
                </>
              ) : (
                <>
                  No email?{" "}
                  <Link href="/forgot-password" className="text-[#2c4a34] underline">
                    Send a new one
                  </Link>
                </>
              )}
            </p>
          </OldEmailLinkGate>
        </div>
      </main>
      <Footer />
    </>
  );
}
