"use client";

import { useEffect, useEffectEvent } from "react";
import { noteSearch, type ShownSearch } from "@/lib/search/searchTrail";

/** Notes the typed search on screen (lib/search/searchTrail.ts). Renders nothing. */
export default function SearchNoter(search: ShownSearch) {
  const note = useEffectEvent(() => noteSearch(search));
  // Every field, so a new search on the same page is noted and a re-render isn't.
  const key = JSON.stringify(search);
  useEffect(() => note(), [key]);
  return null;
}
