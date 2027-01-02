import Image from "next/image";
import type { ReactNode } from "react";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";
import { TONES, type Tone } from "./styles";

export function Label({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`w-fit rounded-full px-3 py-[2px] font-body font-semibold text-[13px] whitespace-nowrap ${TONES[tone].label}`}>{children}</span>;
}

/** A photo filling its box. Decorative: words beside or over it say what it is. */
export function Cover({ url, sizes, focus, className = "" }: { url: string; sizes: string; focus?: string; className?: string }) {
  return <Image src={url} alt="" fill sizes={sizes} unoptimized={skipsImageOptimiser(url)} style={focus ? { objectPosition: focus } : undefined} className={`object-cover ${className}`} />;
}

/** A tall photo with words across the bottom and a label on top. Without a photo it's a plain card in the label's color. */
export function PhotoCard({ url, label, tone, children }: { url: string | null; label: string; tone: Tone; children: ReactNode }) {
  return (
    <span className={`relative flex aspect-[4/5] flex-col justify-between gap-2 overflow-hidden rounded-[18px] p-3 shadow-[0_2px_10px_rgba(66,57,38,0.14)] ${url ? "text-white" : `${TONES[tone].soft} text-[#253022]`}`}>
      {url && (
        <>
          <Cover url={url} sizes="(min-width: 1024px) 15vw, 45vw" />
          <span className="absolute inset-0 bg-linear-to-b from-transparent from-30% to-[#1a1d18]/90" />
        </>
      )}
      <span className="relative">
        <Label tone={tone}>{label}</Label>
      </span>
      <span className="relative font-body font-bold text-[18px] leading-[1.18] text-balance break-words line-clamp-5">{children}</span>
    </span>
  );
}

/** On the green banner: a goal, and how far along it is. `text` replaces "50 new listings", and `note` "3 so far". */
export function Meter({ target, label, text, count, note, children }: { target: number; label?: string; text?: string; count: number; note?: string; children?: ReactNode }) {
  return (
    <>
      <p className="font-body text-[15px] leading-tight">
        {text ? (
          <strong className="text-[calc(22px*var(--bigger))] leading-tight">{text}</strong>
        ) : (
          <>
            <strong className="text-[calc(28px*var(--bigger))] leading-none">{target.toLocaleString("en-US")}</strong> {label}
          </>
        )}
      </p>
      <span aria-hidden="true" className="h-[6px] overflow-hidden rounded-full bg-white/20">
        <span className="block h-full rounded-full bg-[#f3d9a4]" style={{ width: `${Math.min(100, (count / target) * 100)}%` }} />
      </span>
      <p className="flex flex-wrap items-center gap-x-3 font-body text-[13px] text-[#cfdcc6]">
        {note ?? (count >= target ? `${count} so far. We did it!` : `${count} so far`)}
        {children}
      </p>
    </>
  );
}
