import { CONDITIONS_HREF, CONDITIONS_TITLE, CONFIRMATION } from "@/lib/conditions";

/** The link to "Who Belongs on Check Local First" and the box that says the business meets it. */
export default function ConditionsCheckbox({
  checked,
  onChange,
  field,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** useFormSubmit's `field(…)` for this box. */
  field: { id: string; error?: string; onInput?: () => void };
}) {
  const errorId = `${field.id}-error`;
  return (
    <div className="flex flex-col gap-3">
      <p className="font-body text-[14px] text-[#423926]">
        Please read{" "}
        <a
          href={CONDITIONS_HREF}
          target="_blank"
          rel="noopener"
          className="font-semibold text-[#2c4a34] underline underline-offset-4 hover:text-[#253022]"
        >
          {CONDITIONS_TITLE}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
        . It takes about a minute.
      </p>
      <label
        className={`flex items-start gap-3 rounded-[10px] border bg-white p-4 font-body text-[14px] leading-[1.6] text-[#423926] cursor-pointer ${
          field.error ? "border-red-400" : "border-[#c3cabf]"
        }`}
      >
        <input
          id={field.id}
          name={field.id}
          type="checkbox"
          checked={checked}
          aria-invalid={field.error ? true : undefined}
          aria-describedby={field.error ? errorId : undefined}
          onChange={(e) => {
            field.onInput?.();
            onChange(e.target.checked);
          }}
          className="mt-[3px] h-5 w-5 shrink-0 accent-[#2c4a34]"
        />
        <span>{CONFIRMATION}</span>
      </label>
      {field.error && (
        <p id={errorId} className="font-body text-[13px] text-red-700">
          {field.error}
        </p>
      )}
    </div>
  );
}
