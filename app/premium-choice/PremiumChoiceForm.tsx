"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api";
import {
  formatDay,
  readChoiceFragment,
  savePremiumChoice,
  viewPremiumChoice,
  type PremiumChoice,
  type PremiumChoiceView,
} from "@/lib/premiumChoice";

// The hash is only known in the browser; on the server (and the first render) it is "".
const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
const getHash = () => window.location.hash;
const getServerHash = () => "";

const NO_LINK = "This page needs the link from your email. Open the email and click Keep Premium or Switch to Basic.";

const errorText = (err: unknown) =>
  err instanceof ApiError ? err.message : "Something went wrong. Please try again, or reply to the email for help.";

/**
 * Loading the page saves nothing: mail scanners open links, so the choice is saved only
 * when the person clicks a button here. The email's button only preselects it.
 */
export default function PremiumChoiceForm() {
  const hash = useSyncExternalStore(subscribe, getHash, getServerHash);
  const { token, choice: suggested } = readChoiceFragment(hash);

  const [view, setView] = useState<PremiumChoiceView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<PremiumChoice | null>(null);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    viewPremiumChoice(token)
      .then((data) => {
        if (!cancelled) setView(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorText(err));
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function choose(choice: PremiumChoice) {
    if (!token) return;
    setSaving(choice);
    setError(null);
    try {
      setView(await savePremiumChoice(token, choice));
      setJustSaved(true);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(null);
    }
  }

  if (hash && !token) return <Message title="Link not complete" text={NO_LINK} />;
  if (!hash) return <Message title="Keep Premium or switch to Basic" text={NO_LINK} />;
  if (error && !view) return <Message title="We couldn't open your choice" text={error} />;
  if (!view) return <p className="font-body text-[14px] text-[#596155] text-center">Loading…</p>;

  const endDate = formatDay(view.ends_on);
  const current = view.choice;
  const highlighted = current ?? suggested;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 text-center">
        <h1 className="font-display font-bold text-[28px] text-[#423926] leading-tight">{view.business_name}</h1>
        <p className="font-body text-[14px] text-[#596155]">
          Your free Premium ends on {endDate}. Choose what happens next. You can change your mind any time before then.
        </p>
      </div>

      {justSaved && current && (
        <p role="status" className="font-body text-[14px] text-[#2c4a34] bg-[#e7efe5] rounded-[10px] px-4 py-3 text-center">
          {current === "premium"
            ? `Saved: you'll stay on Premium. From the day after ${endDate}, it's ${view.prices.premium} a month.`
            : `Saved: you'll switch to Basic (${view.prices.basic} a month) after ${endDate}. You keep Premium until then.`}
        </p>
      )}
      {!justSaved && current && (
        <p className="font-body text-[14px] text-[#596155] text-center">
          You chose {current === "premium" ? "Keep Premium" : "Switch to Basic"}. You can change it below.
        </p>
      )}

      <div className="flex flex-col gap-3">
        <ChoiceButton
          label={`Keep Premium (${view.prices.premium} a month)`}
          detail="Stay at the top of search, on the homepage, in our Instagram stories, and get member events."
          selected={highlighted === "premium"}
          busy={saving === "premium"}
          disabled={saving !== null}
          onClick={() => choose("premium")}
        />
        <ChoiceButton
          label={`Switch to Basic (${view.prices.basic} a month)`}
          detail="Your listing stays up, without the Premium perks."
          selected={highlighted === "basic"}
          busy={saving === "basic"}
          disabled={saving !== null}
          onClick={() => choose("basic")}
        />
      </div>

      {error && (
        <p role="alert" className="font-body text-[14px] text-[#9b2c2c] text-center">
          {error}
        </p>
      )}
      <p className="font-body text-[13px] text-[#596155] text-center">
        If you don&apos;t choose, you&apos;ll stay on Premium. Questions? Reply to the email and Tessa will help.
      </p>
    </div>
  );
}

function ChoiceButton(props: {
  label: string;
  detail: string;
  selected: boolean;
  busy: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      disabled={props.disabled}
      aria-pressed={props.selected}
      className={`text-left rounded-[12px] border px-5 py-4 flex flex-col gap-1 transition-colors disabled:opacity-60 ${
        props.selected ? "border-[#2c4a34] bg-[#e7efe5]" : "border-[#dbe0d9] bg-white hover:border-[#2c4a34]"
      }`}
    >
      <span className="font-display font-bold text-[16px] text-[#423926]">{props.busy ? "Saving…" : props.label}</span>
      <span className="font-body text-[13px] text-[#596155]">{props.detail}</span>
    </button>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-3 text-center">
      <h1 className="font-display font-bold text-[28px] text-[#423926] leading-tight">{title}</h1>
      <p className="font-body text-[14px] text-[#596155]">{text}</p>
    </div>
  );
}
