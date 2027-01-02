import { useMemo } from "react";
import { listSocialBusinesses, type SocialBusiness } from "@/lib/team/socialPlanner";
import { useApiResource } from "@/lib/useApiResource";

/** The photo that stands for a live business: its main one, or the next best. Never its logo. */
export function facePhoto({ photos }: { photos: readonly { type: string; url: string }[] }): string | null {
  const usable = photos.filter(({ type }) => type !== "logo");
  return (usable.find(({ type }) => type === "listing") ?? usable[0])?.url ?? null;
}

/**
 * Every live business's photo, by id and by slug, for pages that show businesses as cards.
 * A card works without one, so nothing is said when they can't load.
 */
export function useBusinessPhotos(): { byId: ReadonlyMap<number, string | null>; bySlug: ReadonlyMap<string, string | null> } {
  const { data } = useApiResource(listSocialBusinesses);
  return useMemo(() => photoMaps(data ?? []), [data]);
}

export function photoMaps(businesses: readonly SocialBusiness[]) {
  const faces = businesses.map((business) => ({ id: business.id, slug: business.slug, url: facePhoto(business) }));
  return { byId: new Map(faces.map(({ id, url }) => [id, url])), bySlug: new Map(faces.map(({ slug, url }) => [slug, url])) };
}
