import type { ManagedPost } from "@/lib/feed/manage";

/** A post's first photo on the owner and admin pages, in the feed's 4:5 shape. */
export default function PostThumb({ post, className }: { post: ManagedPost; className: string }) {
  const photo = post.photos[0];
  return (
    <div className={`relative flex-shrink-0 aspect-[4/5] rounded-[8px] overflow-hidden bg-[#d9d4cc] ${className}`}>
      {photo?.url && (
        // eslint-disable-next-line @next/next/no-img-element -- a private signed link while the post waits, which the optimiser refuses
        <img src={photo.url} alt={photo.alt_text ?? ""} className="w-full h-full object-cover" />
      )}
    </div>
  );
}
