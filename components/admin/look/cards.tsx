import Image from "next/image";
import { Store, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";
import { TONES, type Tone } from "./styles";

export function Label({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className={`w-fit rounded-full px-3 py-[2px] font-body font-semibold text-[13px] whitespace-nowrap ${TONES[tone].label}`}>{children}</span>;
}

/** A little picture in a colored circle, beside a row or a number. */
export function IconBadge({ Icon, tone, small = false }: { Icon: LucideIcon; tone: Tone; small?: boolean }) {
  return (
    <span aria-hidden="true" className={`grid flex-shrink-0 place-items-center rounded-full ${small ? "size-8" : "size-11"} ${TONES[tone].label}`}>
      <Icon size={small ? 17 : 22} strokeWidth={1.9} />
    </span>
  );
}

/** A photo filling its box. Decorative: words beside or over it say what it is. */
export function Cover({ url, sizes, focus, className = "" }: { url: string; sizes: string; focus?: string; className?: string }) {
  return <Image src={url} alt="" fill sizes={sizes} unoptimized={skipsImageOptimiser(url)} style={focus ? { objectPosition: focus } : undefined} className={`object-cover ${className}`} />;
}

/** A tall photo with words across the bottom and a label on top. Without a photo it's a plain card in the label's color. */
export function PhotoCard({ url, label, tone, short = false, children }: { url: string | null; label?: string; tone: Tone; /** Wider than tall, for a row that isn't the page's main thing. */ short?: boolean; children: ReactNode }) {
  return (
    <span className={`relative flex ${short ? "aspect-[4/3]" : "aspect-[4/5]"} flex-col justify-between gap-2 overflow-hidden rounded-[18px] p-3 shadow-[0_2px_10px_rgba(66,57,38,0.14)] ${url ? "text-white" : `${TONES[tone].soft} text-[#253022]`}`}>
      {url && (
        <>
          <Cover url={url} sizes="(min-width: 1024px) 15vw, 45vw" />
          <span className="absolute inset-0 bg-linear-to-b from-transparent from-30% to-[#1a1d18]/90" />
        </>
      )}
      <span className="relative">{label && <Label tone={tone}>{label}</Label>}</span>
      <span className="relative font-body font-bold text-[18px] leading-[1.18] text-balance break-words line-clamp-5">{children}</span>
    </span>
  );
}

const SOFT = [TONES.rust.soft, TONES.green.soft, TONES.gold.soft];

/**
 * A white card about one business: its photo on top, then what to know and do. Without a photo
 * the top is a soft color with a little shop, so a listing still being made looks cared for.
 */
export function BusinessCard({ id, url, label, tone = "green", wide = false, children }: { id: number; url?: string | null; label?: string; tone?: Tone; /** Opened across the page: the photo moves to the side. */ wide?: boolean; children: ReactNode }) {
  return (
    <div className={`flex h-full flex-col overflow-hidden ${wide ? "lg:grid lg:grid-cols-[28%_minmax(0,1fr)]" : ""} rounded-[22px] border border-[#ebe4d0] bg-white`}>
      <div aria-hidden className={`relative grid aspect-[16/10] ${wide ? "lg:aspect-auto" : ""} place-items-center px-5 ${url ? "bg-[#d9d4cc]" : SOFT[id % SOFT.length]}`}>
        {url ? <Cover url={url} sizes="(min-width: 1280px) 20vw, (min-width: 640px) 45vw, 90vw" /> : <Store strokeWidth={1.5} className="h-14 w-14 text-[#2c4a34]/55" />}
        {label && (
          <span className="absolute left-3 top-3 flex">
            <Label tone={tone}>{label}</Label>
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col items-start gap-2 p-5">{children}</div>
    </div>
  );
}

/** Big numbers on the green banner, two or three at most. */
export function BannerNumbers({ numbers }: { numbers: readonly { value: number; label: string }[] }) {
  return (
    <dl className="flex flex-wrap gap-x-8 gap-y-3 rounded-[16px] bg-white/8 px-5 py-3">
      {numbers.map(({ value, label }) => (
        <div key={label} className="flex min-w-[110px] flex-1 flex-col-reverse justify-end">
          <dt className="font-body text-[13px] text-[#faf6e9]">{label}</dt>
          <dd className="font-body font-bold text-[calc(25px*var(--bigger))] leading-[1.15] tabular-nums">{value.toLocaleString()}</dd>
        </div>
      ))}
    </dl>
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
