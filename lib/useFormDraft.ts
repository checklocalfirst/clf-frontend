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
 */
export function useFormDraft<T extends Record<string, unknown>>(
  key: string,
  values: T,
  restore: (saved: Partial<T>) => void,
  options: { omit?: (keyof T)[] } = {}
) {
  const storageKey = `clf_draft:${key}`;
  const restored = useRef(false);
  // After clear(), don't save again until the values actually change.
  const skipSaveOf = useRef<T | null>(null);
  const omit = options.omit;

  // Restore once, after mount: sessionStorage doesn't exist while rendering on the server.
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    const saved = readDraft(storageKey);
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
    try {
      window.sessionStorage.setItem(storageKey, JSON.stringify(toSave));
    } catch {
      // Storage full or blocked (private mode): drafts are a convenience, so carry on.
    }
  }, [values, storageKey, omit]);

  const clear = useCallback(() => {
    skipSaveOf.current = values;
    try {
      window.sessionStorage.removeItem(storageKey);
    } catch {
      // see above
    }
  }, [storageKey, values]);

  return { clear };
}

function readDraft(storageKey: string): Record<string, unknown> | null {
  try {
    const raw = window.sessionStorage.getItem(storageKey);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
