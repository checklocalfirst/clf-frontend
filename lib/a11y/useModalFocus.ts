"use client";

import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ");

/** The elements Tab can reach inside `root`, in document order. */
export function focusableIn(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest("[hidden], [inert]"));
}

interface ModalFocusOptions {
  /** Whether the dialog is showing. */
  open: boolean;
  /** Called on Escape. The caller closes the dialog. */
  onClose: () => void;
  /** What to focus when it opens; the first focusable element inside by default. */
  initialFocus?: RefObject<HTMLElement | null>;
}

/**
 * Keyboard behaviour for a modal dialog (WAI-ARIA dialog pattern), for anything that covers
 * the page: the phone menu, the Hours dialog. While `open`:
 * - focus moves into `container` (to `initialFocus`, else its first focusable element);
 * - Tab and Shift+Tab cycle inside it and never reach the page behind;
 * - Escape calls `onClose`.
 * When it closes, focus goes back to whatever had it before (the button that opened it),
 * if that is still on the page.
 *
 * The container itself still needs `role="dialog"`, `aria-modal="true"` and a name
 * (`aria-label` or `aria-labelledby`). components/dashboard/ConfirmDialog has its own copy
 * of this logic.
 */
export function useModalFocus(container: RefObject<HTMLElement | null>, { open, onClose, initialFocus }: ModalFocusOptions) {
  // The latest onClose, so a new function each render doesn't re-run the effect (and move focus).
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const root = container.current;
    if (root) (initialFocus?.current ?? focusableIn(root)[0] ?? root).focus();

    // On the document, not the container, so Tab is kept in even after a click on the
    // backdrop has moved focus to the page behind.
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close.current();
        return;
      }
      const root = container.current;
      if (e.key !== "Tab" || !root) return;
      const focusable = focusableIn(root);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement;
      const inside = root.contains(active);
      if (!first) {
        e.preventDefault();
      } else if (e.shiftKey && (active === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      if (opener?.isConnected) opener.focus();
    };
  }, [open, container, initialFocus]);
}
