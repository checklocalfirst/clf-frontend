"use client";

import { useEffect, useRef, type RefObject } from "react";

interface DropdownDismissOptions {
  /** Whether the dropdown is showing. */
  open: boolean;
  /** Called when it should close. The caller closes it. */
  onClose: () => void;
  /** The button that toggles it: Escape puts focus back here. */
  trigger: RefObject<HTMLElement | null>;
}

/**
 * Closes a non-modal dropdown (the header's Membership and account menus) the ways people
 * expect: a click outside it, Escape (focus goes back to its button), or keyboard focus
 * moving to something outside it (Tab past its last link, Shift+Tab before its button).
 * `container` must wrap both the button and the dropdown.
 *
 * Focus leaving for nowhere (a click on empty space, switching windows) doesn't count; the
 * outside click covers the first, and the menu should still be open on return from the second.
 */
export function useDropdownDismiss(container: RefObject<HTMLElement | null>, { open, onClose, trigger }: DropdownDismissOptions) {
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    const root = container.current;
    if (!open || !root) return;

    function handleMouseDown(e: MouseEvent) {
      if (!root!.contains(e.target as Node)) close.current();
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      const focusWasInside = root!.contains(document.activeElement);
      close.current();
      if (focusWasInside) trigger.current?.focus();
    }
    function handleFocusOut(e: FocusEvent) {
      const next = e.relatedTarget;
      if (next instanceof Node && !root!.contains(next)) close.current();
    }

    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    root.addEventListener("focusout", handleFocusOut);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
      root.removeEventListener("focusout", handleFocusOut);
    };
  }, [open, container, trigger]);
}
