"use client";

import { useState, type ComponentProps } from "react";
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
  "h-12 px-4 md:px-6 rounded-full border font-body font-bold text-[16px] md:text-[17px] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2c4a34]";
const green = "bg-forest border-forest text-white hover:bg-forest-dark";
const rust = "bg-terracotta-ink border-terracotta-ink text-white";
const plain = "bg-white border-border text-brown hover:border-forest";
/** The choice in use, on top of its color. */
const chosen = "ring-2 ring-offset-2 ring-forest-dark ring-offset-cream-warm";

/** A dropdown that looks like the buttons beside it, with its arrow clear of the rounded end. */
function PillSelect({ className, ...props }: ComponentProps<"select">) {
  const light = className?.includes("text-white");
  return (
    <span className="relative inline-flex">
      {/* The list itself is drawn by the browser: keep it dark on white. */}
      <select {...props} className={`${pill} appearance-none truncate pr-11! md:pr-12! [&>option]:bg-white [&>option]:text-brown ${className}`} />
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" className={`pointer-events-none absolute right-4 md:right-5 top-1/2 -translate-y-1/2 ${light ? "text-white" : "text-brown"}`}>
        <path d="M2.5 5L7 9.5L11.5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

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
        className={`${pill} disabled:opacity-60 disabled:cursor-not-allowed ${green} ${usingDevice ? chosen : ""}`}
      >
        {locating ? COPY.locating : COPY.nearMe}
      </button>

      <PillSelect
        aria-label={COPY.areaLabel}
        value={nearby?.area?.slug ?? ""}
        onChange={(e) => pickArea(e.target.value)}
        className={`w-[200px] md:w-auto ${rust} ${nearby?.area ? chosen : ""}`}
      >
        <option value="">{COPY.areaPlaceholder}</option>
        {AREAS.map((a) => (
          <option key={a.slug} value={a.slug}>
            {a.name}
          </option>
        ))}
      </PillSelect>

      {nearby && (
        <>
          <PillSelect
            aria-label={COPY.distanceLabel}
            value={nearby.miles}
            onChange={(e) => show({ ...nearby, miles: Number(e.target.value) })}
            className={plain}
          >
            {DISTANCES.map((d) => (
              <option key={d} value={d}>
                {COPY.distance(d)}
              </option>
            ))}
          </PillSelect>
          <button
            type="button"
            onClick={() => show(undefined)}
            className="h-12 px-2 font-body text-[16px] text-brown underline cursor-pointer hover:text-forest"
          >
            {COPY.clear}
          </button>
        </>
      )}
    </div>
  );
}
