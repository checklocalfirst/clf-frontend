"use client";

import { useBusiness } from "@/components/dashboard/BusinessContext";
import OwnerPhotosManager from "@/components/photos/OwnerPhotosManager";

// Owner uploads go to a private review queue; see "Photos" in docs/ARCHITECTURE.md.
export default function PhotosPage() {
  const { business } = useBusiness();
  return <OwnerPhotosManager slug={business.slug} premium={business.business_tier === "premium"} />;
}
