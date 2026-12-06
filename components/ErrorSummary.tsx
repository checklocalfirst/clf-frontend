"use client";

import type { MouseEvent, Ref } from "react";
import type { ErrorSummaryItem } from "@/lib/useFormSubmit";

/**
 * The error box at the top of a form. Lists every problem, links each one to its field,
 * and is announced by screen readers when it appears. Use it with useFormSubmit:
 * `<ErrorSummary {...form.summary} />`.
 */
export default function ErrorSummary({
  title,
  items,
  ref,
}: {
  title: string | null;
  items: ErrorSummaryItem[];
  ref?: Ref<HTMLDivElement>;
}) {
  if (!title && items.length === 0) return null;

  function focusField(e: MouseEvent<HTMLAnchorElement>, targetId: string) {
    const el = document.getElementById(targetId);
    if (!el) return; // let the link behave normally
    e.preventDefault();
    el.focus();
    el.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }

  return (
    <div
      ref={ref}
      role="alert"
      tabIndex={-1}
      className="bg-red-50 border border-red-200 rounded-[8px] px-4 py-3 outline-none focus:ring-2 focus:ring-red-300"
    >
      <p className="font-body font-semibold text-[13px] text-red-700">
        {title ?? "Please fix the problems below."}
      </p>
      {items.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 list-disc pl-5">
          {items.map((item) => {
            const text = item.label ? `${item.label}: ${item.message}` : item.message;
            return (
              <li key={item.key} className="font-body text-[13px] text-red-700">
                {item.targetId ? (
                  <a
                    href={`#${item.targetId}`}
                    onClick={(e) => focusField(e, item.targetId!)}
                    className="underline hover:text-red-800"
                  >
                    {text}
                  </a>
                ) : (
                  text
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
