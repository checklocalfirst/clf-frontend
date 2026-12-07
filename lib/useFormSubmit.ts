"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ApiError, ERROR_MESSAGES } from "./api";

/**
 * The one way forms submit (PLAN §8). It tracks "submitting", turns any thrown error into
 * messages, shows them in an <ErrorSummary> at the top of the form and next to each field,
 * and moves focus to the first problem. No error is ever dropped: messages for fields the
 * form doesn't show, and errors that aren't about a field, still appear in the summary.
 *
 *   const form = useFormSubmit({ fields: { name: "Business name", phone: "Phone" } });
 *
 *   <form onSubmit={form.handleSubmit(async () => { await save(values); toast.success("Saved"); })}>
 *     <ErrorSummary {...form.summary} />
 *     <FormField label="Phone" {...form.field("phone")} value={...} onChange={...} />
 *     <button disabled={form.submitting}>Save</button>
 *   </form>
 *
 * A multi-step wizard can use one hook per step, or call `form.run()` from a button.
 * For checks in the browser, `throw ApiError.validation({ phone: "…" })` inside the action
 * (or call `form.showError`) and it is reported exactly like an API validation error.
 */

/** A field the form shows: its label (for the summary), and its input's DOM id if not the default. */
export type FieldSpec = string | { label: string; id?: string };

export interface UseFormSubmitOptions<F extends string> {
  /** The fields this form shows, keyed by the name the API uses for them. */
  fields?: Record<F, FieldSpec>;
  /** Default DOM id is `${idPrefix}${fieldName}`. Use when several forms share a page. */
  idPrefix?: string;
  /** Shown when something fails without a message we can show (a bug, not an API error). */
  genericError?: string;
}

export interface FormErrors<F extends string> {
  /** The summary's heading. Null when there is nothing to show. */
  general: string | null;
  /** Messages for fields this form shows, shown next to each field. */
  fields: Partial<Record<F, string>>;
  /** Messages the form can't place next to a field; listed in the summary only. */
  other: string[];
}

/** One line in <ErrorSummary>. */
export interface ErrorSummaryItem {
  key: string;
  message: string;
  /** The field's label, shown before the message so people know which box it means. */
  label?: string;
  /** DOM id of the field; when set, the message links to it. */
  targetId?: string;
}

export type SubmitResult<T> = { ok: true; value: T } | { ok: false; error: unknown };

const NO_ERRORS = { general: null, fields: {}, other: [] };

export function useFormSubmit<F extends string = string>(options: UseFormSubmitOptions<F> = {}) {
  const { fields: specs, idPrefix = "", genericError = ERROR_MESSAGES.generic } = options;

  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<FormErrors<F>>(NO_ERRORS);
  // Bumped whenever new errors are shown, so the effect below moves focus after they render.
  const [focusRequest, setFocusRequest] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  // A ref as well as state, so a double click can't start two submissions.
  const inFlight = useRef(false);

  const isField = useCallback(
    (name: string): name is F => !!specs && Object.prototype.hasOwnProperty.call(specs, name),
    [specs]
  );

  const idFor = useCallback(
    (name: F): string => {
      const spec = specs?.[name];
      return (typeof spec === "object" && spec.id) || `${idPrefix}${name}`;
    },
    [specs, idPrefix]
  );

  const labelFor = useCallback(
    (name: F): string | undefined => {
      const spec = specs?.[name];
      return typeof spec === "string" ? spec : spec?.label;
    },
    [specs]
  );

  /** Shows `error` (anything thrown) in the summary and next to the fields it names. */
  const showError = useCallback(
    (error: unknown) => {
      const next: FormErrors<F> = { general: genericError, fields: {}, other: [] };
      if (error instanceof ApiError) {
        next.general = error.message || genericError;
        for (const [name, message] of Object.entries(error.fields)) {
          if (isField(name)) next.fields[name] = message;
          else next.other.push(message);
        }
        next.other.push(...error.formErrors);
      } else {
        // Not from the API, so it's a bug or a browser failure: keep the details for
        // whoever is debugging, and show the person something they can act on.
        console.error(error);
      }
      setErrors(next);
      setFocusRequest((n) => n + 1);
    },
    [genericError, isField]
  );

  /** Runs `action`, tracking `submitting` and showing whatever it throws. */
  const run = useCallback(
    async <T>(action: () => Promise<T>): Promise<SubmitResult<T>> => {
      if (inFlight.current) return { ok: false, error: new Error("Already submitting") };
      inFlight.current = true;
      setSubmitting(true);
      setErrors(NO_ERRORS);
      try {
        return { ok: true, value: await action() };
      } catch (error) {
        showError(error);
        return { ok: false, error };
      } finally {
        inFlight.current = false;
        setSubmitting(false);
      }
    },
    [showError]
  );

  /** An onSubmit handler: prevents the page reload, then runs `action` with the event. */
  const handleSubmit = useCallback(
    <E extends FormEvent<HTMLFormElement>>(action: (event: E) => Promise<unknown>) =>
      (event: E) => {
        event.preventDefault();
        void run(() => action(event));
      },
    [run]
  );

  const clearErrors = useCallback(() => setErrors(NO_ERRORS), []);

  const clearFieldError = useCallback((name: F) => {
    setErrors((prev) => {
      if (!(name in prev.fields)) return prev;
      const fields = { ...prev.fields };
      delete fields[name];
      const empty = Object.keys(fields).length === 0 && prev.other.length === 0;
      return empty ? NO_ERRORS : { ...prev, fields };
    });
  }, []);

  // Move focus to the first field with an error (in page order), or to the summary when
  // no field is to blame, so keyboard and screen-reader users land on the problem.
  useEffect(() => {
    if (focusRequest === 0) return;
    const targets = (Object.keys(errors.fields) as F[])
      .map((name) => document.getElementById(idFor(name)))
      .filter((el): el is HTMLElement => el !== null)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    const target = targets[0] ?? summaryRef.current;
    target?.focus();
    target?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    // Only when a new error is shown, not when one is cleared.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest]);

  const summary = useMemo(() => {
    // In the form's order (the order of `fields`), whatever order the errors came in.
    const order = Object.keys(specs ?? {});
    const fieldErrors = (Object.entries(errors.fields) as [F, string][]).sort(
      ([a], [b]) => order.indexOf(a) - order.indexOf(b)
    );
    const items: ErrorSummaryItem[] = [
      ...fieldErrors.map(([name, message]) => ({
        key: name,
        message,
        label: labelFor(name),
        targetId: idFor(name),
      })),
      ...errors.other.map((message, i) => ({ key: `other-${i}`, message })),
    ];
    return { title: errors.general, items, ref: summaryRef };
  }, [errors, idFor, labelFor, specs]);

  /** Props for <FormField>: its id and its error message. */
  /**
   * Props for one field: its id, its error, and onInput, which clears that error as soon as
   * the person edits the field (so fixed fields stop showing red before the next submit).
   */
  const field = useCallback(
    (name: F) => ({ id: idFor(name), error: errors.fields[name], onInput: () => clearFieldError(name) }),
    [errors.fields, idFor, clearFieldError]
  );

  return {
    submitting,
    errors,
    /** Spread onto <ErrorSummary />. */
    summary,
    field,
    run,
    handleSubmit,
    showError,
    clearErrors,
    clearFieldError,
  };
}
