"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { runPremiumCheckin, type PremiumCheckinReport } from "@/lib/premiumChoice";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";

/**
 * Admin: the daily Premium check-in on demand. "See what happens today" is a preview (no
 * emails to businesses, no plan changes). "Run it now" does what the daily run would.
 */
export default function PremiumCheckinPanel() {
  const token = useToken();
  const confirm = useConfirm();
  const [report, setReport] = useState<PremiumCheckinReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(preview: boolean) {
    if (!token) return;
    setBusy(true);
    setError(null);
    try {
      setReport(await runPremiumCheckin(token, preview));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't run the check-in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const button =
    "px-4 py-2 rounded-full border font-display font-bold text-[12px] uppercase cursor-pointer disabled:opacity-60";

  return (
    <section className="bg-white border border-[#dbe0d9] rounded-[16px] p-5 flex flex-col gap-3">
      <h3 className="font-display font-bold text-[16px] text-[#423926]">Premium check-in</h3>
      <p className="font-body text-[13px] text-[#596155]">
        Every morning, businesses whose free Premium ends in 3 days get the reminder email, and businesses whose free
        Premium ended yesterday are switched to what they chose.
      </p>
      <div className="flex gap-2 flex-wrap">
        <button type="button" disabled={busy} onClick={() => run(true)} className={`${button} bg-white border-[#dbe0d9] text-[#423926]`}>
          See what happens today
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            confirm.ask({
              title: "Run the Premium check-in now?",
              body: "This sends today's reminder emails to businesses and switches plans that are due, the same as the daily run.",
              confirmLabel: "Run it now",
              onConfirm: () => run(false),
            })
          }
          className={`${button} bg-[#2c4a34] border-[#2c4a34] text-white`}
        >
          Run it now
        </button>
      </div>
      {error && <p className="font-body text-[13px] text-red-600">{error}</p>}
      {report && (
        <div className="font-body text-[13px] text-[#423926] flex flex-col gap-1">
          <p className="font-bold">
            {report.mode === "off"
              ? "The daily run is turned off on this site, so nothing happened."
              : report.mode === "preview"
                ? "Preview: nothing was sent or changed."
                : "Done."}
          </p>
          {report.mode !== "off" && report.lines.length === 0 && <p>Nothing is due today.</p>}
          <ul className="list-disc pl-5">
            {report.lines.map((line) => (
              <li key={line}>
                <ReportLine line={line} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {confirm.dialog}
    </section>
  );
}

/** A report line; a choice-page link opens on this site, whatever site the API thinks it serves. */
function ReportLine({ line }: { line: string }) {
  const match = /(https?:\/\/\S+\/premium-choice(#\S+))$/.exec(line);
  if (!match) return <>{line}</>;
  const before = line.slice(0, match.index);
  return (
    <>
      {before}
      <a className="underline" href={`/premium-choice${match[2]}`} target="_blank" rel="noreferrer">
        open it here
      </a>
    </>
  );
}
