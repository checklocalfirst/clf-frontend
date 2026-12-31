"use client";

import { useEffect, useRef, useState } from "react";
import { rewriteTextEdit } from "@/lib/admin/reviews";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { useToken } from "@/lib/auth";
import FormField from "@/components/FormField";
import { confirmButton, linkButton } from "./buttons";

/**
 * "Rewrite with Claude" for one suggested edit. Claude's version goes in the text box below,
 * where it can be changed, sent back for another go, or undone. Publishing stays a separate step.
 */
export default function AskClaude({
  editId,
  text,
  onText,
  onWriting,
}: {
  editId: number;
  /** What's in the box now: Claude works from this. */
  text: string;
  onText: (text: string) => void;
  onWriting: (writing: boolean) => void;
}) {
  const token = useToken();
  const [request, setRequest] = useState("");
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Claude's last answer, and what the box held before it. */
  const [last, setLast] = useState<{ before: string; note: string } | null>(null);
  const call = useRef<AbortController | null>(null);

  // Leaving the page or the filter drops the answer.
  useEffect(() => () => call.current?.abort(), []);

  async function ask() {
    if (!token || !text.trim()) return setError(token ? "Write some text in the box first." : "Your session has ended. Log in again.");
    const controller = new AbortController();
    call.current = controller;
    const working = (on: boolean) => {
      setWriting(on);
      onWriting(on);
    };
    setError(null);
    working(true);
    try {
      const rewrite = await rewriteTextEdit(token, editId, { text, request: request.trim() }, controller.signal);
      if (controller.signal.aborted) return;
      onText(rewrite.text);
      setLast({ before: text, note: rewrite.note });
      setRequest("");
    } catch (err) {
      if (controller.signal.aborted) return;
      setError(err instanceof ApiError ? err.message : ERROR_MESSAGES.generic);
    }
    working(false);
  }

  return (
    <div className="flex flex-col gap-3 rounded-[8px] border border-[#9ca889] bg-[#f0f5ee] p-3">
      <FormField
        label="What should Claude change?"
        id={`ask-claude-${editId}`}
        placeholder="Make it livelier and more interesting to read"
        hint="Leave it empty for a livelier version. Nothing goes live until you publish it."
        error={error ?? undefined}
        maxLength={500}
        value={request}
        onChange={(e) => setRequest(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          e.preventDefault();
          void ask();
        }}
      />
      <div className="flex flex-wrap items-center gap-4">
        <button type="button" className={confirmButton} onClick={() => void ask()}>
          {writing ? "Claude is writing…" : last ? "Rewrite again" : "Rewrite with Claude"}
        </button>
        {last && (
          <button
            type="button"
            className={linkButton}
            onClick={() => {
              onText(last.before);
              setLast(null);
            }}
          >
            Undo Claude&apos;s version
          </button>
        )}
      </div>
      <p aria-live="polite" className="font-body text-[13px] text-[#253022] empty:hidden">
        {writing ? "This takes up to a minute." : last ? `Claude's version is in the box below. ${last.note}` : ""}
      </p>
    </div>
  );
}
