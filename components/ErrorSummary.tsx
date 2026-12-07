"use client";

import type { MouseEvent, Ref } from "react";
import type { ErrorSummaryItem } from "@/lib/useFormSubmit";

/**
 * The lines worth showing under the heading. A line that only repeats the heading goes
 * (e.g. "That code isn't valid." twice, or a used link's message once more as an extra
 * line), and so does a repeated line. The same message for two fields is two lines
 * ("Monday: …", "Tuesday: …"). A field the page doesn't show keeps its message but loses
 * the link and label, which would point nowhere.
 */
export function summaryLines(title: string | null, items: ErrorSummaryItem[], hasField: (id: string) => boolean) {
  const heading = title?.trim();
  const seen = new Set<string>();
  const lines: ErrorSummaryItem[] = [];
  for (const item of items) {
    const message = item.message.trim();
    if (message === heading) continue;
    const line = item.targetId && !hasField(item.targetId) ? { key: item.key, message: item.message } : item;
    const text = line.label ? `${line.label}: ${message}` : message;
    if (seen.has(text)) continue;
    seen.add(text);
    lines.push(line);
  }
  return lines;
}

const fieldOnPage = (id: string) => typeof document === "undefined" || document.getElementById(id) !== null;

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
  const lines = summaryLines(title, items, fieldOnPage);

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
      {lines.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 list-disc pl-5">
          {lines.map((item) => {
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
