"use client";

import { useState } from "react";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";
import { isRoundBadge } from "@/lib/photos/logoShape";

const SAMPLE = 48;

/** False when the browser can't read the picture's pixels: the white circle suits any logo. */
function looksLikeRoundBadge(img: HTMLImageElement): boolean {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = SAMPLE;
    canvas.height = SAMPLE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    ctx.drawImage(img, 0, 0, SAMPLE, SAMPLE);
    return isRoundBadge(ctx.getImageData(0, 0, SAMPLE, SAMPLE).data, SAMPLE, SAMPLE);
  } catch {
    return false;
  }
}

/**
 * The business's logo beside its name, whole, in a white circle with room around it, so
 * square, wide and lettered logos all fit. A logo that is already a round or oval badge
 * drops the circle and fills the space. The name is right next to it, so it has no alt text.
 */
export default function ListingLogo({ logo, className, alt = "" }: { logo: CardPhoto; className: string; alt?: string }) {
  const [badge, setBadge] = useState(false);
  const circle = badge ? "" : "overflow-hidden rounded-full border border-[#423926]/20 bg-white";
  return (
    <span data-listing-logo={badge ? "badge" : "circle"} className={`flex flex-shrink-0 items-center justify-center ${circle} ${className}`}>
      <span className={`relative block ${badge ? "h-full w-full" : "h-[82%] w-[82%]"}`}>
        <StoredPhoto
          photo={{ ...logo, blur_data_url: null }}
          alt={alt}
          sizes="112px"
          className="object-contain"
          focus={false}
          crossOrigin="anonymous"
          onLoad={(e) => setBadge(looksLikeRoundBadge(e.currentTarget))}
        />
      </span>
    </span>
  );
}
