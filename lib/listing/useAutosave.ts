"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

/**
 * Saves a long text answer a moment after the owner stops typing, so "it saves as you go"
 * is literally true for the wizard's writing steps (About, Meet the owner).
 *
 * Continue still does a normal save through useFormSubmit (which shows errors properly).
 * Call `settle()` first: it cancels a pending autosave and waits for one in flight, so an
 * older autosave can never land after the Continue save and overwrite it.
 */
export function useAutosave(value: string, save: (value: string) => Promise<unknown>, delayMs = 1500) {
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const lastSaved = useRef(value);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<Promise<unknown> | null>(null);
  // The latest save function, so a re-render doesn't restart the countdown.
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  useEffect(() => {
    if (value === lastSaved.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      setStatus("saving");
      const attempt: Promise<void> = saveRef.current(value)
        .then(
          () => {
            lastSaved.current = value;
            setStatus("saved");
          },
          // Shown next to the field ("Couldn't save yet"); Continue retries with a full error.
          () => setStatus("error")
        )
        .finally(() => {
          if (inFlight.current === attempt) inFlight.current = null;
        });
      inFlight.current = attempt;
    }, delayMs);
    return () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, [value, delayMs]);

  const settle = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    await inFlight.current;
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
