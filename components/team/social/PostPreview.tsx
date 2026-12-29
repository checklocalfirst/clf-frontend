import Image from "next/image";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";
import type { PostFormat, PostPhoto } from "@/lib/team/socialPlanner";

/** Roughly how the post will look on a phone. */
export default function PostPreview({ caption, photos, video, format, place }: { caption: string; photos: PostPhoto[]; video?: string; format: PostFormat; place: string }) {
  const tall = format === "reel" || format === "story";
  const cover = photos[0];
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="font-body font-semibold text-[13px] text-[#423926]">Preview</figcaption>
      <div className="bg-white border border-[#dbe0d9] rounded-[16px] overflow-hidden max-w-[340px]">
        <div className="flex items-center gap-2 px-3 py-2">
          <Image src="/logo-badge.svg" alt="" width={28} height={28} className="rounded-full" />
          <span className="flex flex-col leading-tight">
            <span className="font-body font-semibold text-[13px] text-[#151814]">checklocalfirstreno</span>
            <span className="font-body text-[11px] text-[#596155]">{place}</span>
          </span>
        </div>
        <div className={`relative bg-[#d9d4cc] ${tall ? "aspect-[9/16]" : "aspect-[4/5]"}`}>
          {cover ? (
            <Image src={cover.url} alt="" fill sizes="340px" unoptimized={skipsImageOptimiser(cover.url)} className="object-cover" />
          ) : video ? (
            <video src={video} muted playsInline preload="metadata" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center px-6 text-center font-body text-[13px] text-[#423926]">
              {tall ? format === "reel" ? "Upload the video, or choose a cover photo." : "Add a link to the video, or choose a photo." : "Choose a photo to see it here."}
            </span>
          )}
          {photos.length > 1 && (
            <span className="absolute top-2 right-2 rounded-full bg-black/60 px-2 py-[2px] font-body text-[11px] text-white">1 of {photos.length}</span>
          )}
        </div>
        <p className="px-3 py-3 font-body text-[13px] leading-[1.45] text-[#151814] whitespace-pre-wrap break-words">
          {caption.trim() || <span className="text-[#596155]">The caption shows here as you write it.</span>}
        </p>
      </div>
    </figure>
  );
}
