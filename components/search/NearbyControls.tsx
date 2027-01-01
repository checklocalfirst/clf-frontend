"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/dashboard/ToastProvider";
import { AREAS, currentPoint, DEFAULT_MILES, DISTANCES, type LocationProblem, type Nearby } from "@/lib/search/nearby";
import { searchHref } from "@/lib/search/paging";

const COPY = {
  nearMe: "Near me",
  locating: "Finding you…",
  areaLabel: "Search near an area",
  areaPlaceholder: "Or pick an area",
  distanceLabel: "How far",
  distance: (miles: number) => `Within ${miles} miles`,
  clear: "Clear location",
  problems: {
    unsupported: "This browser can't share your location. Pick an area instead.",
    denied: "Your browser is blocking your location. Allow it in your browser settings, or pick an area instead.",
    failed: "We couldn't find your location. Try again, or pick an area instead.",
  } satisfies Record<LocationProblem, string>,
};

const pill =
  "h-11 px-3 md:px-4 rounded-full border font-body text-[16px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a34]";
const idle = "bg-white border-border text-brown hover:border-forest";
const chosen = "bg-forest border-forest text-white";

/**
 * Above the results: "Near me" (asks for the device's location), or an area for anyone who
 * would rather not share it, then how far to look. Each choice keeps the words and category
 * and starts again from page 1.
 */
export default function NearbyControls({ nearby, query, category }: { nearby?: Nearby; query: string; category: string }) {
  const router = useRouter();
  const toast = useToast();
  const [locating, setLocating] = useState(false);
  const usingDevice = !!nearby && !nearby.area;
  const miles = nearby?.miles ?? DEFAULT_MILES;

  function show(next: Nearby | undefined) {
    router.push(searchHref({ q: query, category, nearby: next, all: true }));
  }

  async function nearMe() {
    if (usingDevice) {
      show(undefined);
      return;
    }
    setLocating(true);
    try {
      show({ ...(await currentPoint()), miles });
    } catch (problem) {
      toast.error(COPY.problems[problem as LocationProblem] ?? COPY.problems.failed);
    } finally {
      setLocating(false);
    }
  }

  function pickArea(slug: string) {
    const area = AREAS.find((a) => a.slug === slug);
    show(area && { lat: area.lat, lng: area.lng, miles, area });
  }

  return (
    <div className="flex flex-wrap items-center justify-center gap-2 md:gap-3">
      <button
        type="button"
        onClick={nearMe}
        disabled={locating}
        aria-pressed={usingDevice}
        className={`${pill} disabled:opacity-60 disabled:cursor-not-allowed ${usingDevice ? chosen : idle}`}
      >
        {locating ? COPY.locating : COPY.nearMe}
      </button>

      <select
        aria-label={COPY.areaLabel}
        value={nearby?.area?.slug ?? ""}
        onChange={(e) => pickArea(e.target.value)}
        className={`${pill} ${nearby?.area ? chosen : idle}`}
      >
        <option value="">{COPY.areaPlaceholder}</option>
        {AREAS.map((a) => (
          <option key={a.slug} value={a.slug}>
            {a.name}
          </option>
        ))}
      </select>

      {nearby && (
        <>
          <select
            aria-label={COPY.distanceLabel}
            value={nearby.miles}
            onChange={(e) => show({ ...nearby, miles: Number(e.target.value) })}
            className={`${pill} ${idle}`}
          >
            {DISTANCES.map((d) => (
              <option key={d} value={d}>
                {COPY.distance(d)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => show(undefined)}
            className="h-11 px-2 font-body text-[16px] text-brown underline cursor-pointer hover:text-forest"
          >
            {COPY.clear}
          </button>
        </>
      )}
    </div>
  );
}
