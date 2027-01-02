"use client";

import Link from "next/link";
import { useState } from "react";
import type { Insights } from "@/lib/insights";
import { tipsFor, type Tip } from "@/lib/insightTips";
import type { OwnerListing } from "@/lib/listing/types";

const SHOWN = 3;
const actionCls = "w-fit cursor-pointer font-body text-[14px] font-semibold text-[#2c4a34] underline hover:text-[#253022]";

/** What to do about the numbers. Without `listing` (our team's view), only the words: the buttons open the owner's own pages. */
export default function InsightTips({ insights, slug, listing }: { insights: Insights; slug: string; listing?: OwnerListing }) {
  const [all, setAll] = useState(false);
  const tips = tipsFor(insights, listing);

  return (
    <section aria-label="Tips to boost your numbers" className="flex flex-col gap-5 rounded-[16px] border border-[#9ca889] bg-[#f0f5ee] p-5 sm:p-7">
      <div className="flex flex-col gap-1">
        <h3 className="font-display font-bold text-[20px] text-[#253022]">Tips to boost your numbers</h3>
        <p className="font-body text-[14px] text-[#41523d]">Picked from what people are doing on your listing.</p>
      </div>
      <ul className="grid gap-4 xl:grid-cols-3">
        {(all ? tips : tips.slice(0, SHOWN)).map((tip) => (
          <li key={tip.key} className="flex flex-col gap-2 rounded-[12px] bg-white p-5">
            <h4 className="font-body text-[16px] font-semibold leading-snug text-[#253022]">{tip.title}</h4>
            <p className="font-body text-[14px] text-[#423926]">{tip.todo}</p>
            {listing && <Action tip={tip} slug={slug} />}
          </li>
        ))}
      </ul>
      {tips.length > SHOWN && !all && (
        <button type="button" onClick={() => setAll(true)} className={actionCls}>
          Show {tips.length - SHOWN} more
        </button>
      )}
    </section>
  );
}

function Action({ tip: { action, title }, slug }: { tip: Tip; slug: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  if (!action) return null;
  if (action !== "copy_link") {
    return (
      <Link href={action.href} className={actionCls}>
        {action.label}
        <span className="sr-only">: {title}</span>
      </Link>
    );
  }
  const url = `/businesses/${encodeURIComponent(slug)}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }
  return (
    <>
      <button type="button" onClick={copy} className={actionCls}>
        {copied ? "Copied" : "Copy your link"}
      </button>
      <span role="status" className={copied === false ? "font-body text-[14px] text-[#423926] [overflow-wrap:anywhere]" : "sr-only"}>
        {copied === false ? `Your link is ${window.location.origin}${url}` : copied ? "Link copied" : ""}
      </span>
    </>
  );
}
