"use client";

import type { ReactNode } from "react";
import Banner from "@/components/admin/look/Banner";
import { businessTime } from "@/lib/hours";
import { useApiResource } from "@/lib/useApiResource";
import { getMe } from "@/lib/users";

/** "Good Morning" and so on, on Reno's clock. */
export function greeting(now?: Date): string {
  const { minutes } = businessTime(now);
  if (minutes < 12 * 60) return "Good Morning";
  return minutes < 17 * 60 ? "Good Afternoon" : "Good Evening";
}

export default function Greeting({ children }: { children?: ReactNode }) {
  // Without a name (still loading, or it couldn't load) the greeting simply leaves it out.
  const { data: me } = useApiResource(getMe);
  return (
    <Banner
      title={`${greeting()}${me?.first_name ? `, ${me.first_name}` : ""}`}
      script="Look who's here because of you."
      photos={["/membership/little-lupine-owners.jpg"]}
      photoPosition="50% 42%"
    >
      {children}
    </Banner>
  );
}
