"use client";

import { Children, useState, type ReactNode } from "react";
import { SECONDARY_BUTTON } from "@/components/membership/sections";

/**
 * Shows its first child, and one more for each click. Category pages use it because they are
 * cached whole, so they can't read a page number from the address the way /search does.
 */
export default function ShowMore({ label, children }: { label: string; children: ReactNode }) {
  const [shown, setShown] = useState(1);
  const batches = Children.toArray(children);

  return (
    <div className="flex flex-col gap-9 md:gap-12">
      {batches.slice(0, shown)}
      {shown < batches.length && (
        <button type="button" onClick={() => setShown(shown + 1)} className={`${SECONDARY_BUTTON} self-center cursor-pointer`}>
          {label}
        </button>
      )}
    </div>
  );
}
