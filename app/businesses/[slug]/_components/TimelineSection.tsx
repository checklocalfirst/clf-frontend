import Image from "next/image";
import { Fragment, type CSSProperties, type ReactNode } from "react";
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

const HEADING = "HOW THEY STARTED";

function Arrow({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 8H13M13 8L9 4M13 8L9 12" stroke="#423926" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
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
  visitHref,
  businessName,
}: {
  entries: TimelineEntry[];
  visitHref: string | null;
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
      <div className="hidden md:flex flex-col gap-[36px] bg-[#423926] px-[80px] py-[96px]">
        <h2 className="font-display font-bold text-[64px] text-[#faf6e9] tracking-[0.64px] leading-none">{HEADING}</h2>

        {/* Grid rows (photo / dot / text) keep every dot at the same height whichever entries
            have photos; the photo row is dropped when none do. */}
        <div
          className={`grid gap-x-[100px] gap-y-[24px] ${entries.length === 1 ? "max-w-[720px]" : ""}`}
          style={{ gridTemplateColumns: `repeat(${entries.length}, minmax(0, 1fr))` }}
        >
          {/* The line runs through the dots. A lone dot reads as a stray bullet, so one entry has neither. */}
          {showDots && (
            <div className="self-center h-[2px] bg-[rgba(250,246,233,0.25)]" style={{ gridRow: dotRow, gridColumn: "1 / -1" }} />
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
                <p className="font-display font-bold text-[48px] text-[#c9d2cf] tracking-[-0.5px] leading-none">{year}</p>
                <p className="font-body text-[20px] text-[rgba(250,246,233,0.7)] leading-[1.6]">{description}</p>
              </div>
            </Fragment>
          ))}
        </div>

        {visitHref && (
          <div className="flex items-center justify-center pt-[24px]">
            <a
              href={visitHref}
              {...visitProps}
              className="bg-[#faf6e9] rounded-full h-[78px] w-[246px] flex items-center justify-center gap-[12px] hover:bg-white transition-colors"
            >
              <span className="font-display font-bold text-[32px] text-[#423926] tracking-[1px]">VISIT US</span>
              <Arrow size={16} />
            </a>
          </div>
        )}
      </div>

      <div className="md:hidden flex flex-col gap-[32px] bg-[#423926] px-[16px] py-[48px]">
        <h2 className="font-display font-bold text-[26px] text-[#faf6e9] tracking-[0.26px] leading-none">{HEADING}</h2>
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
                <p className="font-display font-bold text-[32px] text-[#c9d2cf] tracking-[-0.5px] leading-none">{year}</p>
                <p className="font-body text-[15px] text-[rgba(250,246,233,0.7)] leading-[1.6]">{description}</p>
              </div>
            </div>
          ))}
        </div>
        {visitHref && (
          <div className="flex items-center justify-center pt-[8px]">
            <a
              href={visitHref}
              {...visitProps}
              className="bg-[#faf6e9] rounded-full h-[56px] w-[200px] flex items-center justify-center gap-[10px] hover:bg-white transition-colors"
            >
              <span className="font-display font-bold text-[18px] text-[#423926] tracking-[1px]">VISIT US</span>
              <Arrow size={14} />
            </a>
          </div>
        )}
      </div>
    </>
  );
}
