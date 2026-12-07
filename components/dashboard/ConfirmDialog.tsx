"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { useToast } from "./ToastProvider";

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
const HEADINGS = "h1, h2, h3, h4";

/**
 * Where focus goes when the dialog closes: back to what opened it, if it's still there and
 * usable. Confirming often removes or switches off that button (a deleted photo, the status
 * just chosen), so then it's the nearest heading still around it, else the page's heading,
 * rather than nowhere (<body>).
 */
function restoreFocus(opener: HTMLElement | null, around: readonly HTMLElement[]) {
  if (opener?.isConnected && !opener.matches(":disabled")) {
    opener.focus();
    return;
  }
  const section = around.find((el) => el.isConnected && el.querySelector(HEADINGS));
  const heading = section?.querySelector<HTMLElement>(HEADINGS) ?? document.querySelector<HTMLElement>("main h1, main h2");
  if (!heading) return;
  if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1; // focusable from script only
  heading.focus();
}

/** The elements around `el`, nearest first, up to <main> (or <body>): recorded on open, since a removed button loses them. */
function ancestorsOf(el: HTMLElement | null): HTMLElement[] {
  const chain: HTMLElement[] = [];
  for (let node = el?.parentElement ?? null; node && node !== document.body; node = node.parentElement) {
    chain.push(node);
    if (node.tagName === "MAIN") break;
  }
  return chain;
}

/**
 * A modal confirmation (WAI-ARIA dialog pattern): `role="dialog"` with `aria-modal`, named
 * by its title and described by its body. While open, Tab stays inside it, Escape cancels,
 * and focus starts on Cancel (the safe choice). On close, focus goes back to whatever opened it,
 * or near it if confirming removed it (restoreFocus).
 */
export default function ConfirmDialog(props: ConfirmDialogProps) {
  if (!props.open) return null;
  // Mounted only while open, so its effects run exactly on open and on close.
  return <DialogPanel {...props} />;
}

function DialogPanel({
  title,
  body,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  danger = true,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId();
  const bodyId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);

  // The latest props, for the document-level key handler below.
  const latest = useRef({ loading, onCancel });
  useEffect(() => {
    latest.current = { loading, onCancel };
  });

  useEffect(() => {
    const active = document.activeElement;
    const opener = active instanceof HTMLElement && active !== document.body ? active : null;
    const around = ancestorsOf(opener);
    cancelButton.current?.focus();

    // On the document, not the panel, so Tab is kept in even after a click on the backdrop
    // has moved focus to the page behind.
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        if (!latest.current.loading) latest.current.onCancel();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const focusable = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const inside = panel.current.contains(document.activeElement);
      if (!first) {
        e.preventDefault();
      } else if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      restoreFocus(opener, around);
    };
  }, []);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 px-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="w-full max-w-[420px] bg-[#faf6e9] border border-[#dbe0d9] rounded-[16px] p-6 flex flex-col gap-4"
      >
        <h2 id={titleId} className="font-display font-bold text-[20px] text-[#423926]">
          {title}
        </h2>
        <p id={bodyId} className="font-body text-[14px] text-[#596155] leading-[1.5]">
          {body}
        </p>
        <div className="flex flex-wrap gap-3 justify-end pt-2">
          <button
            ref={cancelButton}
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="px-5 py-[10px] rounded-[8px] border border-[#dbe0d9] font-display font-bold text-[13px] text-[#423926] uppercase hover:border-[#b7a78c] transition-colors cursor-pointer disabled:opacity-60"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`px-5 py-[10px] rounded-[8px] font-display font-bold text-[13px] text-white uppercase transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
              danger ? "bg-red-600 hover:bg-red-700" : "bg-[#2c4a34] hover:bg-[#253022]"
            }`}
          >
            {loading ? "Please wait..." : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface AskOptions {
  title: string;
  body: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void | Promise<void>;
}

/** Imperative helper: `const confirm = useConfirm(); confirm.ask({...}); return <>{confirm.dialog}</>` */
export function useConfirm() {
  const [options, setOptions] = useState<AskOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const ask = useCallback((opts: AskOptions) => setOptions(opts), []);

  const close = useCallback(() => {
    if (loading) return;
    setOptions(null);
  }, [loading]);

  const confirm = useCallback(async () => {
    if (!options) return;
    setLoading(true);
    try {
      await options.onConfirm();
      setOptions(null);
    } catch (err) {
      // Caller's onConfirm doesn't need its own try/catch — failures land here,
      // get a toast, and leave the dialog open so the user can retry or cancel.
      toast.error(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [options, toast]);

  const dialog = (
    <ConfirmDialog
      open={!!options}
      title={options?.title ?? ""}
      body={options?.body ?? ""}
      confirmLabel={options?.confirmLabel}
      cancelLabel={options?.cancelLabel}
      danger={options?.danger}
      loading={loading}
      onConfirm={confirm}
      onCancel={close}
    />
  );

  return { ask, dialog };
}
