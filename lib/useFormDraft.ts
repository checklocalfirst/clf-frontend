"use client";

import { useCallback, useEffect, useRef } from "react";

/**
 * Keeps an unsent form's values in sessionStorage, so a reload, a back button or a
 * detour to check an email doesn't wipe what someone typed. Drafts last for the browser
 * tab only and are never shared with the server.
 *
 *   const [values, setValues] = useState(EMPTY);
 *   const draft = useFormDraft("signup-business", values, (saved) =>
 *     setValues((v) => ({ ...v, ...saved }))
 *   );
 *   // after a successful submit:
 *   draft.clear();
 *
 * Never keep secrets in a draft: list password (and similar) fields in `omit`.
 *
 * readDraft / writeDraft / clearDraft are the same storage for a draft that isn't one
 * form's values (e.g. signup's plan choice, which only applies to one business).
 */
export function useFormDraft<T extends Record<string, unknown>>(
  key: string,
  values: T,
  restore: (saved: Partial<T>) => void,
  options: { omit?: (keyof T)[] } = {}
) {
  const restored = useRef(false);
  // After clear(), don't save again until the values actually change.
  const skipSaveOf = useRef<T | null>(null);
  const omit = options.omit;

  // Restore once, after mount: sessionStorage doesn't exist while rendering on the server.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const saved = readDraft(key);
    if (!saved) return;
    // Only take keys the form still has, with the same type, in case the form changed
    // between deploys.
    const usable: Partial<T> = {};
    for (const name of Object.keys(values) as (keyof T)[]) {
      if (omit?.includes(name)) continue;
      const value = saved[name as string];
      if (value !== undefined && typeof value === typeof values[name]) {
        usable[name] = value as T[keyof T];
      }
    }
    if (Object.keys(usable).length > 0) restore(usable);
    // Runs once on mount by design.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!restored.current || values === skipSaveOf.current) return;
    const toSave: Record<string, unknown> = { ...values };
    for (const name of omit ?? []) delete toSave[name as string];
    writeDraft(key, toSave);
  }, [values, key, omit]);

  const clear = useCallback(() => {
    skipSaveOf.current = values;
    clearDraft(key);
  }, [key, values]);

  return { clear };
}

const storageKeyFor = (key: string) => `clf_draft:${key}`;

/** Saves a draft for this tab. Never pass secrets. */
export function writeDraft(key: string, values: Record<string, unknown>): void {
  try {
    window.sessionStorage.setItem(storageKeyFor(key), JSON.stringify(values));
  } catch {
    // Storage full or blocked (private mode): drafts are a convenience, so carry on.
  }
}

export function clearDraft(key: string): void {
  try {
    window.sessionStorage.removeItem(storageKeyFor(key));
  } catch {
    // see writeDraft
  }
}

/** This tab's draft under `key`, or null when there's none (or it can't be read). */
export function readDraft(key: string): Record<string, unknown> | null {
  try {
    const raw = window.sessionStorage.getItem(storageKeyFor(key));
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
