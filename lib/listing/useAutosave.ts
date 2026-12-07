"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

/** How to send a save: `keepalive` when the page is going away, so the browser still sends it. */
export interface AutosaveOptions {
  keepalive: boolean;
}

/**
 * Saves a long text answer a moment after the owner stops typing, so "it saves as you go"
 * is literally true for the wizard's writing steps (About, Meet the owner).
 *
 * - Saves run one at a time, in order. Each saves the newest text when its turn comes, so
 *   an older save can never land after a newer one and overwrite it.
 * - Leaving the step (unmounting), hiding the tab or leaving the page (a reload, closing
 *   the tab) saves anything typed since the last save straight away, instead of dropping it
 *   with the timer. When the page is going away the save is sent with `keepalive`, and
 *   without waiting for one in flight, since a queued save would never start.
 *
 * Continue still does a normal save through useFormSubmit (which shows errors properly).
 * Call `settle()` first: it cancels a pending autosave and waits for the one in flight.
 */
export function useAutosave(
  value: string,
  save: (value: string, options: AutosaveOptions) => Promise<unknown>,
  delayMs = 1500
) {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const lastSaved = useRef(value);
  const latest = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The save in flight (or the last one), so the next waits its turn.
  const chain = useRef<Promise<void>>(Promise.resolve());
  // The text being sent right now, if any.
  const sending = useRef<string | null>(null);
  const mounted = useRef(false);
  // The latest save function, so a re-render doesn't restart the countdown.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  /** Queues a save of whatever is newest when its turn comes; skipped if that's saved. */
  const saveLatest = useCallback((keepalive = false): Promise<void> => {
    const turn = chain.current.then(async () => {
      const text = latest.current;
      if (text === lastSaved.current) return;
      if (mounted.current) setStatus("saving");
      sending.current = text;
      try {
        await saveRef.current(text, { keepalive });
        lastSaved.current = text;
        if (mounted.current) setStatus("saved");
      } catch {
        // Shown next to the field ("Couldn't save yet"); Continue retries with a full error.
        if (mounted.current) setStatus("error");
      } finally {
        sending.current = null;
      }
    });
    chain.current = turn;
    return turn;
  }, []);

  useEffect(() => {
    latest.current = value;
    if (value === lastSaved.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      void saveLatest();
    }, delayMs);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [value, delayMs, saveLatest]);

  // Leaving the step: save what was typed since the last save, now. (This cleanup runs
  // after the countdown's, which has already cancelled the timer.)
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (latest.current !== lastSaved.current) void saveLatest();
    };
  }, [saveLatest]);

  // Hiding the tab (the page may never come back) or leaving the page (a reload, closing
  // the tab): save now rather than when the countdown ends.
  useEffect(() => {
    function cancelCountdown() {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    }
    function onVisibilityChange() {
      if (document.visibilityState !== "hidden") return;
      cancelCountdown();
      if (latest.current !== lastSaved.current) void saveLatest(true);
    }
    function onPageHide() {
      cancelCountdown();
      const text = latest.current;
      if (text === lastSaved.current || text === sending.current) return;
      if (sending.current === null) {
        void saveLatest(true);
        return;
      }
      // A save is in flight and the page is going: one queued behind it would never start,
      // so send this one now. (It's newer, and sent after, so it's the one that sticks.)
      void saveRef.current(text, { keepalive: true }).then(() => (lastSaved.current = text), () => {});
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [saveLatest]);

  const settle = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    await chain.current;
  }, []);

  /** Call after a successful manual save so the same text isn't autosaved again. */
  const markSaved = useCallback((saved: string) => {
    lastSaved.current = saved;
  }, []);

  return { status, settle, markSaved };
}

export const AUTOSAVE_TEXT: Readonly<Record<AutosaveStatus, string>> = {
  idle: "",
  saving: "Saving…",
  saved: "Saved",
  error: "Couldn't save yet. We'll try again when you press Continue.",
};
