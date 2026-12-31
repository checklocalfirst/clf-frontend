"use client";

import { businessTime } from "@/lib/hours";
import { useApiResource } from "@/lib/useApiResource";
import { getMe } from "@/lib/users";

/** "Good morning" and so on, on Reno's clock. */
export function greeting(now?: Date): string {
  const { minutes } = businessTime(now);
  if (minutes < 12 * 60) return "Good morning";
  return minutes < 17 * 60 ? "Good afternoon" : "Good evening";
}

export default function Greeting() {
  // Without a name (still loading, or it couldn't load) the greeting simply leaves it out.
  const { data: me } = useApiResource(getMe);
  return (
    <h2 className="font-display font-bold text-[24px] text-[#423926]">
      {greeting()}
      {me?.first_name && `, ${me.first_name}`}
    </h2>
  );
}
