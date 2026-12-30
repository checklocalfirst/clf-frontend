"use client";

import { useState } from "react";
import StoredPhoto from "@/components/photos/StoredPhoto";
import type { CardPhoto } from "@/lib/directory";
import { focalPointOf } from "@/lib/photos/focus";
import { logoStyle, lookAtLogo, type LogoLook } from "@/lib/photos/logoShape";

/**
 * The business's logo beside its name, whole, in a white circle with room around it, so
 * square, wide and lettered logos all fit. Blank space in the file is evened out so the logo
 * sits in the middle, unless someone has placed it themselves with "Adjust". A logo that is
 * already a round or oval badge drops the circle and fills the space. The name is right next
 * to it, so it has no alt text.
 */
export default function ListingLogo({ logo, className, alt = "" }: { logo: CardPhoto; className: string; alt?: string }) {
  const [look, setLook] = useState<LogoLook>({ badge: false, auto: null });
  const placed = focalPointOf(logo);
  const badge = look.badge && !placed;
  const circle = badge ? "" : "overflow-hidden rounded-full border border-[#423926]/20 bg-white";
  return (
    <span data-listing-logo={badge ? "badge" : "circle"} className={`flex flex-shrink-0 items-center justify-center ${circle} ${className}`}>
      <span className={`relative block ${badge ? "h-full w-full" : "h-[82%] w-[82%]"}`} style={logoStyle(placed ?? look.auto)}>
        <StoredPhoto
          photo={{ ...logo, blur_data_url: null }}
          alt={alt}
          sizes="160px"
          className="object-contain"
          focus={false}
          crossOrigin="anonymous"
          onLoad={(e) => setLook(lookAtLogo(e.currentTarget))}
        />
      </span>
    </span>
  );
}
