import type { ReactNode } from "react";
import { ScriptText } from "@/components/ScriptLine";
import { satisfy } from "@/lib/scriptFont";
import { Cover } from "./cards";

/** The green banner at the top of a page. Up to three photos sit on its right; with none, the words get the whole width. */
export default function Banner({ eyebrow, title, script, photos = [], compact = false, focus, art, children }: { eyebrow?: string; title: string; script?: string | null; photos?: readonly string[]; compact?: boolean; /** What part of the photo to keep in view, such as "50% 20%". */ focus?: string; /** A drawing (art.tsx) in place of photos. */ art?: ReactNode; children?: ReactNode }) {
  const shown = photos.slice(0, compact ? 2 : 3);
  return (
    <section className={`grid grid-cols-[minmax(0,1fr)] overflow-hidden rounded-[28px] bg-[#2c4a34] text-[#faf6e9] ${shown.length > 0 || art ? "lg:grid-cols-[minmax(0,1fr)_38%]" : ""}`}>
      <div className={`flex flex-col justify-center gap-6 px-6 sm:px-10 ${compact ? "py-6" : "py-10 lg:min-h-[440px]"}`}>
        <div className="flex flex-col gap-2">
          {eyebrow && <p className="font-body font-semibold text-[15px] text-[#cfdcc6]">{eyebrow}</p>}
          <h2 className={`font-body font-bold leading-[1.12] text-balance ${compact ? "text-[26px]" : "text-[30px]"} ${compact ? "sm:text-[calc(28px*var(--bigger))]" : "sm:text-[calc(42px*var(--bigger))]"}`}>{title}</h2>
          {script && (
            <p className={`${satisfy.className} ${compact ? "text-[26px] sm:text-[calc(27px*var(--bigger))]" : "text-[30px] sm:text-[calc(34px*var(--bigger))]"} leading-[1.3] text-[#f3d9a4]`}>
              <ScriptText>{script}</ScriptText>
            </p>
          )}
        </div>
        {children}
      </div>
      {art}
      {shown.length > 0 && (
        <div className={`grid min-h-[200px] gap-2 ${shown.length > 1 ? "grid-cols-2" : ""} ${shown.length > 2 ? "grid-rows-2" : ""}`}>
          {shown.map((url, i) => (
            <span key={url} className={`relative block ${shown.length > 2 && i === 0 ? "row-span-2" : ""}`}>
              <Cover url={url} sizes={shown.length > 1 ? "(min-width: 1024px) 25vw, 50vw" : "(min-width: 1024px) 38vw, 100vw"} focus={focus} />
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
