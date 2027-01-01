import Image from "next/image";
import { Fragment, type CSSProperties, type ReactNode } from "react";
import TrackedLink from "@/components/TrackedLink";
import type { AnalyticsEventType } from "@/lib/business-dashboard";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";

export interface TimelineEntry {
  year: string;
  description: string;
  /** An approved timeline photo for this slot, if any. */
  photoUrl?: string;
  /** How the square frame shows that photo (focusStyle: focal point and zoom; API 056/057). */
  photoStyle?: CSSProperties;
  /** While adding photos: fills the photo's frame instead (EditableListing). */
  slot?: (where: "computer" | "phone") => ReactNode;
}

const HEADING = "How They Started";

function Arrow({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8H13M13 8L9 4M13 8L9 12" stroke="#a8552f" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * "How they started": the Premium timeline. Desktop lays the entries out on a line with
 * a dot each; phones stack them. "Visit us" goes to the map, or the website for businesses
 * without a public address, and is left out when there's neither.
 */
export default function TimelineSection({
  entries,
  slug,
  visitHref,
  visitLabel = "Visit Us",
  visitEvent = "address_click",
  businessName,
}: {
  entries: TimelineEntry[];
  slug: string;
  visitHref: string | null;
  /** The button's words: say where it goes, so "Visit Website" when visitHref is the website. */
  visitLabel?: string;
  /** What a click on it counts as, to match. */
  visitEvent?: AnalyticsEventType;
  /** For the photos' alt text: "<business> in <year>". */
  businessName: string;
}) {
  const hasPhoto = entries.some((e) => e.photoUrl || e.slot);
  const showDots = entries.length > 1;
  const dotRow = hasPhoto ? 2 : 1;
  const external = visitHref?.startsWith("http");
  const visitProps = external ? { target: "_blank", rel: "noopener noreferrer" } : {};

  return (
    <>
      <div className="hidden md:flex flex-col gap-[36px] bg-terracotta-ink page-x py-20">
        <h2 className="font-display font-bold text-[40px] leading-[1.15] tracking-[-0.5px] text-cream-warm">{HEADING}</h2>

        {/* Grid rows (photo / dot / text) keep every dot at the same height whichever entries
            have photos; the photo row is dropped when none do. */}
        <div
          className={`grid gap-x-[100px] gap-y-[24px] ${entries.length === 1 ? "max-w-[720px]" : ""}`}
          style={{ gridTemplateColumns: `repeat(${entries.length}, minmax(0, 1fr))` }}
        >
          {/* The line runs through the dots. A lone dot reads as a stray bullet, so one entry has neither. */}
          {showDots && (
            <div className="self-center h-[2px] bg-[rgba(250,246,233,0.4)]" style={{ gridRow: dotRow, gridColumn: "1 / -1" }} />
          )}
          {entries.map(({ year, photoUrl, photoStyle, description, slot }, i) => (
            <Fragment key={i}>
              {hasPhoto && (
                <div className="self-end flex justify-center" style={{ gridRow: 1, gridColumn: i + 1 }}>
                  {(photoUrl || slot) && (
                    <div className="bg-[#faf6e9] rounded-[4px] shadow-[0px_8px_8px_rgba(0,0,0,0.25)] p-[12px] pb-[24px] w-[240px] max-w-full">
                      <div className="relative w-full aspect-square rounded-[2px] overflow-hidden">
                        {slot ? slot("computer") : photoUrl && <Image src={photoUrl} unoptimized={skipsImageOptimiser(photoUrl)} alt={`${businessName} in ${year}`} fill sizes="240px" className="object-cover" style={photoStyle} />}
                      </div>
                    </div>
                  )}
                </div>
              )}
              {showDots && (
                <div className="relative z-10 flex items-center justify-center h-[40px]" style={{ gridRow: dotRow, gridColumn: i + 1 }}>
                  <div className="w-[16px] h-[16px] rounded-full bg-[#faf6e9]" />
                </div>
              )}
              <div
                className="flex flex-col gap-[16px] min-w-0"
                style={{ gridRow: showDots ? dotRow + 1 : dotRow, gridColumn: i + 1 }}
              >
                <p className="font-display font-bold text-[40px] text-cream-warm tracking-[-0.5px] leading-none">{year}</p>
                <p className="font-body text-[20px] 2xl:text-[22px] text-cream-warm leading-[1.6]">{description}</p>
              </div>
            </Fragment>
          ))}
        </div>

        {visitHref && (
          <div className="flex items-center justify-center pt-[24px]">
            <TrackedLink
              slug={slug}
              event={visitEvent}
              href={visitHref}
              {...visitProps}
              className="bg-[#faf6e9] rounded-full h-[64px] px-10 flex items-center justify-center gap-[10px] hover:bg-white transition-colors"
            >
              <span className="font-display font-bold text-[20px] text-terracotta-ink">{visitLabel}</span>
              <Arrow size={16} />
            </TrackedLink>
          </div>
        )}
      </div>

      <div className="md:hidden flex flex-col gap-[32px] bg-terracotta-ink px-[16px] py-14">
        <h2 className="text-center font-display font-bold text-[28px] leading-[1.15] tracking-[-0.5px] text-cream-warm">{HEADING}</h2>
        <div className="flex flex-col gap-[32px]">
          {entries.map(({ year, photoUrl, photoStyle, description, slot }, i) => (
            <div key={i} className="flex flex-col gap-[16px]">
              {(photoUrl || slot) && (
                <div className="bg-[#faf6e9] rounded-[4px] shadow-[0px_8px_8px_rgba(0,0,0,0.25)] p-[10px] pb-[20px] w-[180px] mx-auto">
                  <div className="relative w-full aspect-square rounded-[2px] overflow-hidden">
                    {slot ? slot("phone") : photoUrl && <Image src={photoUrl} unoptimized={skipsImageOptimiser(photoUrl)} alt={`${businessName} in ${year}`} fill sizes="180px" className="object-cover" style={photoStyle} />}
                  </div>
                </div>
              )}
              <div className="flex flex-col gap-[8px] text-center">
                <p className="font-display font-bold text-[30px] text-cream-warm tracking-[-0.5px] leading-none">{year}</p>
                <p className="font-body text-[19px] text-cream-warm leading-[1.6]">{description}</p>
              </div>
            </div>
          ))}
        </div>
        {visitHref && (
          <div className="flex items-center justify-center pt-[8px]">
            <TrackedLink
              slug={slug}
              event={visitEvent}
              href={visitHref}
              {...visitProps}
              className="bg-[#faf6e9] rounded-full h-[56px] min-w-[200px] px-8 flex items-center justify-center gap-[10px] hover:bg-white transition-colors"
            >
              <span className="font-display font-bold text-[18px] text-terracotta-ink">{visitLabel}</span>
              <Arrow size={14} />
            </TrackedLink>
          </div>
        )}
      </div>
    </>
  );
}
