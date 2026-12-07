"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clearDraft, readDraft, writeDraft } from "@/lib/useFormDraft";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

/** How to send a save: `keepalive` when the page is going away, so the browser still sends it. */
export interface AutosaveOptions {
  keepalive: boolean;
}

export interface AutosaveConfig {
  /** How long after the last keystroke to save. */
  delayMs?: number;
  /**
   * Keeps unsaved text in this tab when the page goes away (see restoreAutosaveDraft).
   * Unique per box, e.g. `listing:<slug>:description`.
   */
  draftKey?: string;
  /**
   * What the server has, when `value` starts from a restored draft, so the draft is sent
   * again. Read on the first render only; defaults to `value`.
   */
  savedValue?: string;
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
 * - With a `draftKey`, hiding the tab or leaving the page also keeps the unsaved text in
 *   this tab's sessionStorage. A reload can read the listing before that last save lands,
 *   so the step starts from restoreAutosaveDraft() and this hook sends the draft again.
 *   The draft is cleared once a save of it is confirmed.
 *
 * Continue still does a normal save through useFormSubmit (which shows errors properly).
 * Call `settle()` first: it cancels a pending autosave and waits for the one in flight.
 */
export function useAutosave(
  value: string,
  save: (value: string, options: AutosaveOptions) => Promise<unknown>,
  { delayMs = 1500, draftKey, savedValue }: AutosaveConfig = {}
) {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const lastSaved = useRef(savedValue ?? value);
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

  /** The server has `text`: drop the tab's draft, unless something newer is waiting. */
  const confirmSaved = useCallback(
    (text: string) => {
      lastSaved.current = text;
      if (draftKey && latest.current === text) clearDraft(draftKey);
    },
    [draftKey]
  );

  /** Queues a save of whatever is newest when its turn comes; skipped if that's saved. */
  const saveLatest = useCallback(
    (keepalive = false): Promise<void> => {
      const turn = chain.current.then(async () => {
        const text = latest.current;
        if (text === lastSaved.current) return;
        if (mounted.current) setStatus("saving");
        sending.current = text;
        try {
          await saveRef.current(text, { keepalive });
          confirmSaved(text);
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
    },
    [confirmSaved]
  );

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
  // the tab): save now rather than when the countdown ends, and keep the text in the tab
  // in case the next page reads the listing before this save lands.
  useEffect(() => {
    function cancelCountdown() {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    }
    function keepDraft() {
      if (!draftKey) return;
      // The server may have the last confirmed save, or the one in flight if it lands first.
      const bases = sending.current === null ? [lastSaved.current] : [lastSaved.current, sending.current];
      writeDraft(draftKey, { text: latest.current, bases } satisfies AutosaveDraft);
    }
    function onVisibilityChange() {
      if (document.visibilityState !== "hidden") return;
      cancelCountdown();
      if (latest.current === lastSaved.current) return;
      keepDraft();
      void saveLatest(true);
    }
    function onPageHide() {
      cancelCountdown();
      const text = latest.current;
      if (text === lastSaved.current) return;
      keepDraft();
      if (text === sending.current) return;
      if (sending.current === null) {
        void saveLatest(true);
        return;
      }
      // A save is in flight and the page is going: one queued behind it would never start,
      // so send this one now. (It's newer, and sent after, so it's the one that sticks.)
      void saveRef.current(text, { keepalive: true }).then(() => confirmSaved(text), () => {});
    }
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [saveLatest, confirmSaved, draftKey]);

  const settle = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    await chain.current;
  }, []);

  /** Call after a successful manual save (or withdraw) so the same text isn't autosaved again. */
  const markSaved = useCallback(
    (saved: string) => {
      lastSaved.current = saved;
      // The box now matches the server, so a kept draft is out of date.
      if (draftKey) clearDraft(draftKey);
    },
    [draftKey]
  );

  return { status, settle, markSaved };
}

/** Unsaved text kept in the tab, and the server text it was typed over (see keepDraft). */
interface AutosaveDraft {
  text: string;
  bases: string[];
}

function readAutosaveDraft(key: string): AutosaveDraft | null {
  const saved = readDraft(key);
  if (!saved || typeof saved.text !== "string" || !Array.isArray(saved.bases)) return null;
  return { text: saved.text, bases: saved.bases.filter((base): base is string => typeof base === "string") };
}

/**
 * The text a box should start with: this tab's unsaved draft (useAutosave's `draftKey`)
 * when the server still has the text the draft was typed over, i.e. the save sent as the
 * last page went away hasn't landed yet. Otherwise the server's text, and the draft is
 * dropped: either that save landed, or the text has changed since (another tab or device),
 * and a stale draft must never overwrite newer words.
 *
 * Pass `serverText` to useAutosave as `savedValue`, so a restored draft is sent again.
 */
export function restoreAutosaveDraft(key: string, serverText: string): string {
  const draft = readAutosaveDraft(key);
  // The API trims what it saves.
  const server = serverText.trim();
  if (draft && draft.text.trim() !== server && draft.bases.some((base) => base.trim() === server)) {
    return draft.text;
  }
  clearDraft(key);
  return serverText;
}

export const AUTOSAVE_TEXT: Readonly<Record<AutosaveStatus, string>> = {
  idle: "",
  saving: "Saving…",
  saved: "Saved",
  error: "Couldn't save yet. We'll try again when you press Continue.",
};
