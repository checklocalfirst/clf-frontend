"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import { fillExampleAnswers } from "./exampleAnswers";

const buttonCls =
  "rounded-[8px] bg-[#faf6e9] px-4 py-2 font-display text-[13px] font-bold text-[#253022] hover:bg-white cursor-pointer disabled:opacity-60";

/**
 * TEST SITE ONLY (branch `staging`): never merge into main. For walking through sign-up:
 * start again from step 1, or fill the page in with made-up answers.
 */
export default function TestSiteBar() {
  const pathname = usePathname();
  const { logout } = useAuth();
  const [busy, setBusy] = useState<"fill" | "restart" | null>(null);
  if (!pathname.startsWith("/signup") && !pathname.startsWith("/dashboard")) return null;

  async function startOver() {
    setBusy("restart");
    await logout();
    for (const key of Object.keys(window.sessionStorage)) {
      if (key.startsWith("clf_draft:")) window.sessionStorage.removeItem(key);
    }
    window.location.assign("/signup?type=business");
  }

  async function fill() {
    setBusy("fill");
    await fillExampleAnswers().catch(() => {});
    setBusy(null);
  }

  return (
    <>
      <div className="h-[130px] sm:h-[70px]" aria-hidden="true" />
      <aside
        aria-label="Test site"
        className="fixed inset-x-0 bottom-0 z-[150] flex flex-wrap items-center gap-x-4 gap-y-2 bg-[#423926] px-4 py-3 text-white"
      >
        <button type="button" className={buttonCls} disabled={busy !== null} onClick={fill}>
          {busy === "fill" ? "Filling in…" : "Fill in example answers"}
        </button>
        <button type="button" className={buttonCls} disabled={busy !== null} onClick={startOver}>
          {busy === "restart" ? "Starting over…" : "Start over from step 1"}
        </button>
        <p className="font-body text-[12px]">Test site. Pretend card: 4242 4242 4242 4242, 12/30, 123, ZIP 89501</p>
      </aside>
    </>
  );
}
