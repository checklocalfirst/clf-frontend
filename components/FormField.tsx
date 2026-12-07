"use client";

import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import type { NormalizeResult } from "@/lib/normalize";

const inputBase =
  "h-[44px] w-full bg-white border rounded-[8px] px-4 font-body text-[14px] text-[#423926] placeholder:text-tan-ink outline-none transition-colors disabled:opacity-60 disabled:cursor-not-allowed";
const textareaBase =
  "w-full min-h-[100px] bg-white border rounded-[8px] px-4 py-3 font-body text-[14px] text-[#423926] placeholder:text-tan-ink outline-none transition-colors resize-none disabled:opacity-60 disabled:cursor-not-allowed";
const okBorder = "border-[#dbe0d9] focus:border-[#2c4a34]";
const errBorder = "border-red-400 focus:border-red-500";
const labelCls = "font-body font-semibold text-[13px] text-[#423926]";
const hintCls = "font-body text-[12px] text-[#596155]";
const errorCls = "font-body text-[12px] text-red-600";

type BaseProps = {
  label: string;
  id: string;
  /** Error to show under the field (usually from useFormSubmit's `field(name)`). */
  error?: string;
  hint?: string;
  className?: string;
  /**
   * Cleans the value when the field loses focus, e.g. normalizePhoneForDisplay from
   * lib/normalize.ts. A problem is shown under the field when it loses focus (once a press
   * on another control is released, so the error can't move that control mid-click).
   */
  normalize?: (raw: string) => NormalizeResult;
  /** Receives the cleaned value. Needed for controlled fields; uncontrolled ones are updated in place. */
  onNormalize?: (value: string) => void;
};

type OwnKeys = keyof BaseProps | "as";

type InputProps = BaseProps &
  Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className"> & { as?: "input" };

type TextareaProps = BaseProps &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "className"> & { as: "textarea" };

type SelectProps = BaseProps &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "id" | "className"> & {
    as: "select";
    children: ReactNode;
  };

export type FormFieldProps = InputProps | TextareaProps | SelectProps;

const OWN_KEYS: OwnKeys[] = ["label", "id", "error", "hint", "className", "normalize", "onNormalize", "as"];

/*
 * Pressing another control (Continue) takes focus off a field partway through the press. If
 * the field's blur error appeared then, it would push that control down before the press
 * ended, and the press would miss it. So an error found during a press waits until the
 * press is over. A press lasts from pointerdown to its click: on a phone the field loses
 * focus after the finger lifts, just before the click.
 */
let presses = 0; // counts presses, so an old press's fallback can't end a newer one
let pressing = false;
let waiting: (() => void)[] = [];
let listening = false;

function endPress() {
  pressing = false;
  const show = waiting;
  waiting = [];
  setTimeout(() => show.forEach((fn) => fn()), 0); // after the click's own handlers
}

function listenForPresses() {
  if (listening || typeof window === "undefined") return;
  listening = true;
  window.addEventListener("pointerdown", () => {
    presses += 1;
    pressing = true;
  }, true);
  window.addEventListener("click", endPress, true);
  // A press that ends without a click (a scroll, a drag, a release outside the window).
  const noClick = () => {
    const press = presses;
    setTimeout(() => {
      if (pressing && press === presses) endPress();
    }, 1000);
  };
  window.addEventListener("pointerup", noClick, true);
  window.addEventListener("pointercancel", noClick, true);
}

/** Runs `show` now, or once the press in progress is over. */
function whenPressEnds(show: () => void) {
  if (pressing) waiting.push(show);
  else show();
}

/** The props that belong on the input/textarea/select itself. */
function controlProps<P extends object>(props: P): Omit<P, OwnKeys> {
  const rest: Record<string, unknown> = { ...(props as Record<string, unknown>) };
  for (const key of OWN_KEYS) delete rest[key];
  return rest as Omit<P, OwnKeys>;
}

/**
 * Label + input/textarea/select + hint/error, in the site's form style.
 *
 * Accessible by default: the label is tied to the control, an error marks it
 * aria-invalid, and the hint or error is linked with aria-describedby so screen readers
 * read it with the field.
 */
export default function FormField(props: FormFieldProps) {
  const { label, id, error, hint, className = "", normalize, onNormalize } = props;
  // A problem found by `normalize` on blur; cleared as soon as the person edits again.
  const [blurError, setBlurError] = useState<string | null>(null);
  const shownError = error || blurError || undefined;
  // Edits so far, so a blur error held during a press isn't shown over a newer edit.
  const edits = useRef(0);
  useEffect(() => {
    if (normalize) listenForPresses();
  }, [normalize]);
  function edited() {
    edits.current += 1;
    setBlurError(null);
  }

  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [shownError ? errorId : hint ? hintId : null, props["aria-describedby"]].filter(Boolean).join(" ") ||
    undefined;
  const a11y = {
    id,
    "aria-invalid": shownError ? (true as const) : undefined,
    "aria-describedby": describedBy,
  };

  function handleBlur(e: FocusEvent<HTMLInputElement | HTMLTextAreaElement>) {
    if (!normalize) return;
    const raw = e.currentTarget.value;
    if (raw.trim() === "") {
      setBlurError(null); // blank is for the form (or the API) to judge, not a format problem
      return;
    }
    const result = normalize(raw);
    if (!result.ok) {
      const at = edits.current;
      whenPressEnds(() => {
        if (edits.current === at) setBlurError(result.error);
      });
      return;
    }
    setBlurError(null);
    if (result.value === raw) return;
    if (onNormalize) onNormalize(result.value);
    else e.currentTarget.value = result.value;
  }

  let control: ReactNode;
  if (props.as === "textarea") {
    const rest = controlProps(props);
    control = (
      <textarea
        name={id}
        {...rest}
        {...a11y}
        className={`${textareaBase} ${shownError ? errBorder : okBorder}`}
        onChange={(e) => {
          edited();
          rest.onChange?.(e);
        }}
        onBlur={(e) => {
          handleBlur(e);
          rest.onBlur?.(e);
        }}
      />
    );
  } else if (props.as === "select") {
    const rest = controlProps(props);
    control = (
      <select name={id} {...rest} {...a11y} className={`${inputBase} ${shownError ? errBorder : okBorder}`}>
        {props.children}
      </select>
    );
  } else {
    const rest = controlProps(props);
    control = (
      <input
        name={id}
        {...rest}
        {...a11y}
        className={`${inputBase} ${shownError ? errBorder : okBorder}`}
        onChange={(e) => {
          edited();
          rest.onChange?.(e);
        }}
        onBlur={(e) => {
          handleBlur(e);
          rest.onBlur?.(e);
        }}
      />
    );
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      {control}
      {shownError ? (
        <p id={errorId} className={errorCls}>
          {shownError}
        </p>
      ) : (
        hint && (
          <p id={hintId} className={hintCls}>
            {hint}
          </p>
        )
      )}
    </div>
  );
}
