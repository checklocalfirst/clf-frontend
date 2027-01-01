import { Children, type ReactNode } from "react";
import { satisfy } from "@/lib/scriptFont";

/** The script font's own colon is so tight it reads as a period, so we draw a clearer one. */
function ScriptColon() {
  return (
    <>
      <span className="sr-only">:</span>
      <svg aria-hidden viewBox="0 0 26 50" className="ml-[0.08em] inline-block h-[0.5em] w-[0.26em] align-baseline" fill="currentColor">
        <circle cx="17" cy="9" r="6.5" />
        <circle cx="8" cy="43" r="6.5" />
      </svg>
    </>
  );
}

/** Swaps each colon in the text for the drawn one, kept on the same line as the word before it. */
function withClearColons(text: string): ReactNode {
  return text.split(/(\S+:)/).map((part, i) =>
    part.endsWith(":") ? (
      <span key={i} className="relative whitespace-nowrap">
        {part.slice(0, -1)}
        <ScriptColon />
      </span>
    ) : (
      part
    ),
  );
}

/**
 * The one line on a page that gets said with a smile, in the brand's script font.
 * Keep it to one short sentence per section, at this size or larger: script is slow to read.
 */
export default function ScriptLine({ children }: { children: ReactNode }) {
  return (
    <span className={`${satisfy.className} block mt-4 text-balance text-[28px] md:text-[36px] leading-[1.3]`}>
      {Children.map(children, (child) => (typeof child === "string" ? withClearColons(child) : child))}
    </span>
  );
}
