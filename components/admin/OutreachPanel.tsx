"use client";

import { useEffect, useId, useRef, useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import {
  audienceKey,
  audienceSize,
  previewOutreach,
  sendOutreach,
  type OutreachAudience,
  type OutreachPreview,
  type OutreachSendResult,
  type OutreachSkip,
} from "@/lib/admin/outreach";
import { notifyAdminCountsChanged } from "@/lib/admin/needsAttention";
import { useFormSubmit } from "@/lib/useFormSubmit";
import EmailPreview from "./EmailPreview";
import TimeAgo from "./TimeAgo";

const primaryButton =
  "rounded-[8px] bg-[#2c4a34] px-5 py-[10px] font-display text-[13px] font-bold uppercase text-white transition-colors hover:bg-[#253022] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60";
const secondaryButton =
  "rounded-[8px] border border-[#dbe0d9] px-5 py-[10px] font-display text-[13px] font-bold uppercase text-[#423926] transition-colors hover:border-[#b7a78c] cursor-pointer disabled:opacity-60";

interface PreviewState {
  /** audienceKey of what was previewed; a different selection makes this preview stale. */
  key: string;
  /** Exactly what was previewed, so Send sends the same request. */
  audience: OutreachAudience;
  data: OutreachPreview;
}

function SkipList({ title, items, nameFor }: { title: string; items: OutreachSkip[]; nameFor: (id: string | number) => string }) {
  if (items.length === 0) return null;
  return (
    <div className="font-body text-[13px] text-[#423926]">
      <p className="font-semibold">
        {title} ({items.length})
      </p>
      <ul className="mt-1 list-disc pl-5">
        {items.map((item, i) => (
          <li key={`${item.id}-${i}`}>
            {nameFor(item.id)}:{" "}
            {item.lastSentAt ? (
              // The same wording and rounding as the lists' "Last reminder" column.
              <>
                Emailed <TimeAgo iso={item.lastSentAt} />
              </>
            ) : (
              item.reason
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Preview, confirm, send. Nothing is sent until the admin has seen a preview of exactly
 * this selection and ticked the confirmation; changing the selection voids the preview.
 */
export default function OutreachPanel({
  audience,
  title,
  recipient,
  nameFor = (id) => String(id),
  onSent,
}: {
  audience: OutreachAudience;
  /** The panel's heading, e.g. Send “Finish your listing”. */
  title: string;
  /** What to call the people, singular and plural. */
  recipient: { one: string; many: string };
  /** A readable name for an id in skip and failure lists. */
  nameFor?: (id: string | number) => string;
  /** After a send: refresh the list and clear the selection. */
  onSent: () => void;
}) {
  const token = useToken();
  const toast = useToast();
  const form = useFormSubmit({ genericError: "That didn't work. Please try again." });
  const headingId = useId();
  const confirmId = useId();
  const previewHeading = useRef<HTMLHeadingElement>(null);
  const resultHeading = useRef<HTMLHeadingElement>(null);

  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [confirmedKey, setConfirmedKey] = useState<string | null>(null);
  const [action, setAction] = useState<"preview" | "send" | null>(null);
  const [result, setResult] = useState<OutreachSendResult | null>(null);

  const size = audienceSize(audience);
  const currentKey = audienceKey(audience);
  const activePreview = preview && preview.key === currentKey ? preview : null;
  const confirmed = activePreview !== null && confirmedKey === activePreview.key;
  const people = (n: number) => `${n} ${n === 1 ? recipient.one : recipient.many}`;

  // Move keyboard and screen-reader users to what just appeared.
  useEffect(() => {
    if (activePreview) previewHeading.current?.focus();
  }, [activePreview?.key]); // eslint-disable-line react-hooks/exhaustive-deps -- only when a new preview arrives
  useEffect(() => {
    if (result) resultHeading.current?.focus();
  }, [result]);

  function requireToken(): string {
    if (!token) throw new ApiError(401, "Your session has ended. Log in again.");
    return token;
  }

  async function handlePreview() {
    setResult(null);
    setAction("preview");
    const snapshot = audience;
    const outcome = await form.run(() => previewOutreach(requireToken(), snapshot));
    setAction(null);
    if (!outcome.ok) return;
    setPreview({ key: audienceKey(snapshot), audience: snapshot, data: outcome.value });
    setConfirmedKey(null);
  }

  async function handleSend() {
    if (!activePreview || !confirmed) return; // the button is disabled; this is belt and braces
    setAction("send");
    const outcome = await form.run(() => sendOutreach(requireToken(), activePreview.audience));
    setAction(null);
    if (!outcome.ok) return;
    setResult(outcome.value);
    setPreview(null);
    setConfirmedKey(null);
    toast.success(`Sent ${outcome.value.sent} ${outcome.value.sent === 1 ? "email" : "emails"}.`);
    notifyAdminCountsChanged();
    onSent();
  }

  const count = activePreview?.data.count ?? 0;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-4 rounded-[16px] border border-[#dbe0d9] bg-white p-5">
      <h3 id={headingId} className="font-display text-[16px] font-bold text-[#423926]">
        {title}
      </h3>
      <ErrorSummary {...form.summary} />

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void handlePreview()} disabled={size === 0 || form.submitting} className={primaryButton}>
          {action === "preview" ? "Loading preview…" : `Preview email to ${people(size)}`}
        </button>
        {size === 0 && <p className="font-body text-[13px] text-[#596155]">Tick who to email first.</p>}
        {preview && !activePreview && (
          <p className="font-body text-[13px] text-amber-800">The selection changed. Preview again before sending.</p>
        )}
      </div>

      {activePreview && (
        <div className="flex flex-col gap-4 border-t border-[#dbe0d9] pt-4">
          <h4 ref={previewHeading} tabIndex={-1} className="font-display text-[15px] font-bold text-[#423926] outline-none">
            Preview: {people(count)} will get this email
          </h4>
          <SkipList title="Skipped" items={activePreview.data.skipped} nameFor={nameFor} />
          {activePreview.data.sample && <EmailPreview sample={activePreview.data.sample} />}

          {count > 0 ? (
            <>
              <div className="flex items-start gap-2">
                <input
                  id={confirmId}
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmedKey(e.target.checked ? activePreview.key : null)}
                  className="mt-[3px] h-4 w-4 accent-[#2c4a34] cursor-pointer"
                />
                <label htmlFor={confirmId} className="font-body text-[13px] text-[#423926] cursor-pointer">
                  I&apos;ve checked this email. Send it to {people(count)}.
                </label>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleSend()}
                  disabled={!confirmed || form.submitting}
                  className={primaryButton}
                >
                  {action === "send" ? "Sending…" : `Send to ${count}`}
                </button>
                <button type="button" onClick={() => setPreview(null)} disabled={form.submitting} className={secondaryButton}>
                  Cancel
                </button>
              </div>
            </>
          ) : (
            <p className="font-body text-[13px] text-[#596155]">Nobody to send to: everyone selected was skipped.</p>
          )}
        </div>
      )}

      {result && (
        <div role="status" className="flex flex-col gap-2 rounded-[8px] border border-[#9ca889] bg-[#f0f5ee] p-4">
          <h4 ref={resultHeading} tabIndex={-1} className="font-display text-[15px] font-bold text-[#2c4a34] outline-none">
            Sent {result.sent}. Skipped {result.skipped}. Failed {result.failed}.
          </h4>
          <SkipList title="Skipped" items={result.skips} nameFor={nameFor} />
          <SkipList title="Failed" items={result.failures} nameFor={nameFor} />
        </div>
      )}
    </section>
  );
}
