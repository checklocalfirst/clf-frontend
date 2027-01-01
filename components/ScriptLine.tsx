import { Children, type ReactNode } from "react";
import { satisfy } from "@/lib/scriptFont";

/** The script font's own colon is so tight it reads as a period, so we draw a clearer one.
 *  The gap before it keeps its top dot clear of a "t"'s crossbar, as in "Fun fact:". */
function ScriptColon() {
  return (
    <>
      <span className="sr-only">:</span>
      <svg aria-hidden viewBox="0 0 26 50" className="ml-[0.16em] inline-block h-[0.5em] w-[0.26em] align-baseline" fill="currentColor">
        <circle cx="16" cy="13" r="7.5" />
        <circle cx="9" cy="42" r="7.5" />
      </svg>
    </>
  );
}

/**
 * Wrap any text set in the script font in this. It swaps each colon for the drawn one, kept on
 * the same line as the word before it. ScriptLine already does.
 */
export function ScriptText({ children }: { children: string }) {
  return children.split(/(\S+:)/).map((part, i) =>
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
      {Children.map(children, (child) => (typeof child === "string" ? <ScriptText>{child}</ScriptText> : child))}
    </span>
  );
}
