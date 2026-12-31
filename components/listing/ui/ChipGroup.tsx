"use client";

/**
 * A labelled set of toggle chips ("How do customers find you?", categories). Each chip is
 * a button with aria-pressed; the group's id is where useFormSubmit sends focus when the
 * group has an error. Spread useFormSubmit's `field(name)` onto it, as onto a FormField:
 * its onInput clears the group's error as soon as a chip is toggled.
 */
export interface ChipOption<V extends string | number> {
  value: V;
  label: string;
  /** Small tag after the label, e.g. "New". */
  badge?: string;
}

export default function ChipGroup<V extends string | number>({
  id,
  label,
  hint,
  error,
  options,
  selected,
  onToggle,
  onInput,
  isDisabled,
  oneRow = false,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  options: readonly ChipOption<V>[];
  selected: readonly V[];
  onToggle: (value: V) => void;
  /** Runs on every toggle, like a text box's onInput (useFormSubmit clears the error here). */
  onInput?: () => void;
  /** Disables an unselected chip, e.g. once the maximum is chosen. */
  isDisabled?: (value: V) => boolean;
  /** Seven equal chips across on a computer (the days), without ticks so the names fit. */
  oneRow?: boolean;
}) {
  const messageId = `${id}-${error ? "error" : "hint"}`;
  return (
    <div
      id={id}
      role="group"
      aria-labelledby={`${id}-label`}
      aria-describedby={error || hint ? messageId : undefined}
      tabIndex={-1}
      className="flex flex-col gap-3 outline-none"
    >
      <p id={`${id}-label`} className="font-body font-semibold text-[13px] text-[#423926]">
        {label}
      </p>
      <div className={`flex flex-wrap gap-2 ${oneRow ? "lg:grid lg:grid-cols-7" : ""}`}>
        {options.map((option) => {
          const on = selected.includes(option.value);
          const disabled = !on && !!isDisabled?.(option.value);
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={on}
              disabled={disabled}
              onClick={() => {
                onInput?.();
                onToggle(option.value);
              }}
              className={`min-h-[40px] ${oneRow ? "px-4 lg:px-1" : "px-4"} py-2 rounded-full border font-body text-[13px] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                on
                  ? "bg-[#2c4a34] border-[#2c4a34] text-white"
                  : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
              }`}
            >
              {on && !oneRow && <span aria-hidden="true">✓ </span>}
              {option.label}
              {option.badge && (
                <span className="ml-2 rounded-full bg-terracotta-ink px-2 py-[1px] text-[10px] font-semibold text-white">
                  {option.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
      {error ? (
        <p id={messageId} className="font-body text-[12px] text-red-600">
          {error}
        </p>
      ) : (
        hint && (
          <p id={messageId} className="font-body text-[12px] text-[#596155]">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
