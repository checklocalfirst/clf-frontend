"use client";

import { useState } from "react";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import type { OwnerTextEdit } from "@/lib/listing/textReview";
import Notice from "./ui/Notice";

/** Said after an edit is withdrawn, once the notice for it has gone. */
export const WITHDRAWN_MESSAGE = "Edit withdrawn. Your live text is unchanged.";

/**
 * Next to a field whose words are reviewed (PLAN §11): "In review" with a way to take the
 * edit back (after a confirm, since the new words are discarded), or "Not published" with
 * our team's note. After a withdraw it says so; otherwise it shows nothing when there's
 * neither. Copy rules (PLAN §10.3a): never name a person, never promise a time.
 */
export default function TextReviewNotice({
  edit,
  live,
  onWithdraw,
}: {
  edit: OwnerTextEdit | undefined;
  /** The text on the listing now. */
  live: string | null;
  /** Withdraws the edit and re-reads the listing; throws to show an error. */
  onWithdraw: () => Promise<void>;
}) {
  const confirm = useConfirm();
  const [error, setError] = useState<string | null>(null);
  // The edit this notice withdrew. Its success line shows until another edit comes along.
  const [withdrawnId, setWithdrawnId] = useState<number | null>(null);
  if (edit && withdrawnId !== null && edit.id !== withdrawnId) setWithdrawnId(null);

  if (!edit) {
    if (withdrawnId === null) return null;
    return (
      <Notice tone="success" role="status">
        <p>{WITHDRAWN_MESSAGE}</p>
      </Notice>
    );
  }
  const editId = edit.id;

  function askToWithdraw() {
    setError(null);
    confirm.ask({
      title: "Withdraw your edit?",
      body: "Your new wording is discarded and won't be reviewed. Your listing keeps the text it shows now.",
      confirmLabel: "Withdraw edit",
      cancelLabel: "Keep my edit",
      onConfirm: async () => {
        try {
          await onWithdraw();
          setWithdrawnId(editId);
        } catch (err) {
          // Shown next to the button (the dialog closes either way), where the person is looking.
          setError(err instanceof Error && err.message ? err.message : "Your edit couldn't be withdrawn. Try again.");
        }
      },
    });
  }

  if (edit.status === "dismissed") {
    return (
      <Notice tone="warning">
        <p>
          <strong>Not published.</strong> Our team reviewed your last edit and kept the current text, shown below.
        </p>
        {edit.note && <p className="mt-1 whitespace-pre-line">Note from our team: {edit.note}</p>}
      </Notice>
    );
  }

  return (
    <Notice tone="info">
      <div className="flex flex-col gap-2">
        <p>
          <strong>In review.</strong> Our team reviews changes to your wording before they go live. Your listing
          keeps its current text until then, and we&apos;ll email you once your edit has been reviewed.
        </p>
        {live?.trim() && (
          <details>
            <summary className="cursor-pointer font-semibold">What your listing shows now</summary>
            <p className="mt-1 whitespace-pre-line">{live}</p>
          </details>
        )}
        <button
          type="button"
          onClick={askToWithdraw}
          className="self-start font-display text-[12px] font-bold uppercase text-[#2c4a34] underline cursor-pointer"
        >
          Withdraw my edit
        </button>
        {error && (
          <p role="alert" className="text-red-700">
            {error}
          </p>
        )}
      </div>
      {confirm.dialog}
    </Notice>
  );
}
