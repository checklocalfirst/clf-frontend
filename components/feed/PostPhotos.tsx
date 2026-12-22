"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import ScrollArrow from "@/components/ScrollArrow";
import type { FeedPhoto } from "@/lib/feed/types";
import { usePrefersReducedMotion } from "@/lib/useMediaQuery";

/** A post's photos in a 4:5 frame: swipe on a phone, arrows on a computer, dots for where you are. */
export default function PostPhotos({ photos, eager }: { photos: FeedPhoto[]; eager: boolean }) {
  const row = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const reducedMotion = usePrefersReducedMotion();
  const several = photos.length > 1;

  function show(index: number) {
    const el = row.current;
    el?.scrollTo({ left: index * el.clientWidth, behavior: reducedMotion ? "auto" : "smooth" });
  }

  return (
    <div className="relative group">
      <ul
        ref={row}
        onScroll={(e) => setCurrent(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden bg-[#d9d4cc]"
      >
        {photos.map((photo, i) => (
          <li key={photo.url} className="relative w-full flex-shrink-0 snap-center aspect-[4/5]">
            <Image
              src={photo.url}
              alt={photo.alt}
              fill
              loading={eager && i === 0 ? "eager" : "lazy"}
              sizes="(min-width: 640px) 500px, 100vw"
              className="object-cover"
            />
          </li>
        ))}
      </ul>

      {several && (
        <>
          <div className="hidden md:flex absolute inset-x-3 top-1/2 -translate-y-1/2 justify-between pointer-events-none [&>button]:pointer-events-auto">
            <ScrollArrow size="sm" direction="left" label="Previous photo" disabled={current === 0} onClick={() => show(current - 1)} />
            <ScrollArrow size="sm" direction="right" label="Next photo" disabled={current === photos.length - 1} onClick={() => show(current + 1)} />
          </div>
          <p className="absolute top-3 right-3 bg-[#151814]/75 text-white font-mono text-[12px] rounded-full px-[10px] py-1">
            <span className="sr-only">Photo </span>
            {current + 1}
            <span aria-hidden="true">/</span>
            <span className="sr-only"> of </span>
            {photos.length}
          </p>
          <div aria-hidden="true" className="absolute bottom-3 inset-x-0 flex justify-center gap-[6px] pointer-events-none">
            {photos.map((photo, i) => (
              <span key={photo.url} className={`w-[7px] h-[7px] rounded-full shadow ${i === current ? "bg-white" : "bg-white/50"}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
