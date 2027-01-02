"use client";

import Link from "next/link";
import Banner from "@/components/admin/look/Banner";
import { Label } from "@/components/admin/look/cards";
import { facePhoto } from "@/components/admin/look/photos";
import { useAdminBusiness } from "@/components/dashboard/AdminBusinessContext";
import { STATUS_LABELS } from "@/lib/admin/businesses";

/** The top of one business's page: its name over its own photo, and the way to see it as shoppers do. */
export default function BusinessBanner() {
  const { business } = useAdminBusiness();
  const live = business.status === "approved";
  const photo = facePhoto({ photos: business.photos.map(({ photo_type, photo_url }) => ({ type: photo_type, url: photo_url })) });
  return (
    <Banner compact title={business.name} script={live ? "Out there for all of Reno to find." : "Let's get them out there."} photos={photo ? [photo] : []}>
      <div className="flex flex-wrap items-center gap-4">
        <Label tone={live ? "green" : "gold"}>{live ? "Live" : STATUS_LABELS[business.status]}</Label>
        {live && (
          <Link href={`/businesses/${business.slug}`} target="_blank" className="font-body font-semibold text-[15px] underline">
            See it on the site
          </Link>
        )}
      </div>
    </Banner>
  );
}
