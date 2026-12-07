"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useAuth, accountHomeFor, type AuthUser } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { memberSignupHref } from "@/lib/join-now";
import { safeNextPath } from "@/lib/safeRedirect";

const COPY = {
  heading: "LOG IN",
  subheading: "Welcome back to Check Local First.",
  registeredMessage: "Account created! Log in below.",
  expiredMessage: "Your session expired — log back in to continue.",
  emailLabel: "Email",
  passwordLabel: "Password",
  forgotPassword: "Forgot password?",
  submitIdle: "LOG IN",
  submitLoading: "Logging in...",
  noAccountPrompt: "Don't have an account?",
  signUpLink: "Sign up",
  invalidCredentials: "Invalid email or password.",
  genericError: "Something went wrong. Please try again.",
};

/**
 * Where to go once signed in: the page that sent them here (?next=, only ever a path on
 * this site, never another origin), else their account home. Client-only (reads the URL).
 */
function destinationFor(accountType: AuthUser["accountType"]): string {
  return safeNextPath(new URLSearchParams(window.location.search).get("next")) ?? accountHomeFor(accountType);
}

export default function LoginPage() {
  const router = useRouter();
  const { user, loading: authLoading, login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [justRegistered, setJustRegistered] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  // "Sign up" keeps ?next= too, so signing up instead still returns them there.
  const [signupHref, setSignupHref] = useState("/signup");

  // Already signed in: go on rather than showing the form again. This also runs right
  // after a successful login (user changes), so it must go to the same place as the submit
  // below; it used to always go to the account home, which silently replaced ?next=.
  useEffect(() => {
    if (!authLoading && user) {
      router.replace(destinationFor(user.accountType));
    }
  }, [authLoading, user, router]);

  // Reading window.location has to happen post-mount (not during render) so the
  // server-rendered HTML and the client's first paint match before this fills in.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- URL flags are client-only; setting them during render would cause a hydration mismatch
    setJustRegistered(params.has("registered"));
    setSessionExpired(params.has("expired"));
    setSignupHref(memberSignupHref(params.get("next")));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await login(email, password);
      router.push(destinationFor(data.accountType));
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message || COPY.invalidCredentials
          : COPY.genericError
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Header />

      <main className="bg-[#faf6e9] min-h-[calc(100vh-96px)] flex flex-col items-center justify-center py-8 px-4 md:py-14">
        <div className="w-full max-w-[480px]">
          <div className="bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-8 md:p-12 flex flex-col gap-6 w-full">

            <div className="flex flex-col items-center gap-3">
              <h1 className="font-display font-bold text-[32px] text-[#423926] leading-none text-center">
                {COPY.heading}
              </h1>
              <p className="font-body text-[14px] text-[#b7a78c] text-center">
                {COPY.subheading}
              </p>
            </div>

            {justRegistered && (
              <div className="bg-[#f0f5ee] border border-[#9ca889] rounded-[8px] px-4 py-3">
                <p className="font-body text-[13px] text-[#2c4a34]">
                  {COPY.registeredMessage}
                </p>
              </div>
            )}

            {sessionExpired && (
              <div className="bg-[#faf6e9] border border-[#b7a78c] rounded-[8px] px-4 py-3">
                <p className="font-body text-[13px] text-[#423926]">
                  {COPY.expiredMessage}
                </p>
              </div>
            )}

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-[8px] px-4 py-3">
                <p className="font-body text-[13px] text-red-700">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-6 w-full">
              <div className="flex flex-col gap-2">
                <label htmlFor="email" className="font-body font-semibold text-[13px] text-[#423926]">
                  {COPY.emailLabel}
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="h-[44px] w-full bg-white border border-[#dbe0d9] rounded-[8px] px-4 font-body text-[14px] text-[#423926] placeholder:text-[#b7a78c] outline-none focus:border-[#2c4a34] transition-colors"
                />
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="font-body font-semibold text-[13px] text-[#423926]">
                    {COPY.passwordLabel}
                  </label>
                  <Link
                    href="/forgot-password"
                    className="font-body text-[12px] text-[#b7a78c] hover:text-[#2c4a34] transition-colors"
                  >
                    {COPY.forgotPassword}
                  </Link>
                </div>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="h-[44px] w-full bg-white border border-[#dbe0d9] rounded-[8px] px-4 font-body text-[14px] text-[#423926] placeholder:text-[#b7a78c] outline-none focus:border-[#2c4a34] transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#2c4a34] rounded-[8px] py-[14px] font-display font-bold text-[16px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? COPY.submitLoading : COPY.submitIdle}
              </button>
            </form>

            <p className="font-body text-[13px] text-[#b7a78c] text-center">
              {COPY.noAccountPrompt}{" "}
              <Link
                href={signupHref}
                className="text-[#2c4a34] underline hover:text-[#253022] transition-colors"
              >
                {COPY.signUpLink}
              </Link>
            </p>
          </div>
        </div>
      </main>

      <Footer />
    </>
  );
}
