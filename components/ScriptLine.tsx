import type { ReactNode } from "react";
import { satisfy } from "@/lib/scriptFont";

/**
 * The one line on a page that gets said with a smile, in the brand's script font.
 * Keep it to one short sentence per section, at this size or larger: script is slow to read.
 */
export default function ScriptLine({ children }: { children: ReactNode }) {
  return <span className={`${satisfy.className} block mt-4 text-balance text-[28px] md:text-[36px] leading-[1.3]`}>{children}</span>;
}
