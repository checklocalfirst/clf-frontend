"use client";

import { useCallback, useEffect, useEffectEvent, useState } from "react";
import { useAuth } from "./auth";
import { ApiError } from "./api";

/**
 * Fetches a resource with the signed-in person's token, re-running when `deps` change or
 * `refetch()` is called. A 401 is handled by apiFetch itself (it refreshes the session, or
 * sends the person to /login?expired=1), so this only handles everything else.
 *
 * It follows WHO is signed in (the user id), not the token. The token changes every time
 * the session refreshes (about hourly, or when another tab refreshes it), and refetching
 * then flipped `loading` and made the dashboards swap everything for a spinner, losing
 * uploads in progress, unsaved text and open dialogs. Each fetch still uses the latest
 * token. If a different person signs in, the previous person's data is dropped at once.
 *
 * `loading` is true while any fetch runs, including a refetch while `data` still holds the
 * last answer. To keep a page (and whatever someone is doing on it) on screen during a
 * refetch, show a full-page spinner only for `loading && !data`.
 */
export function useApiResource<T>(
  fetcher: (token: string) => Promise<T>,
  deps: unknown[] = []
) {
  const { user } = useAuth();
  const userId = user?.user_id;
  const token = user?.access_token;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Whose data this is. When someone else signs in, forget the last person's data during
  // this render (React's "adjust state when a prop changes" pattern), before it can show.
  const [dataOwner, setDataOwner] = useState(userId);
  if (dataOwner !== userId) {
    setDataOwner(userId);
    setData(null);
    setError(null);
    setLoading(true);
  }

  const refetch = useCallback(() => setReloadKey((k) => k + 1), []);

  // The latest token and fetcher, without making them reasons to fetch again.
  const load = useEffectEvent(() => fetcher(token ?? ""));

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- resetting loading/error state ahead of an async fetch, the standard data-fetching-effect shape
    setLoading(true);
    setError(null);

    load()
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof ApiError ? err.message : "Something went wrong.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // deps is caller-controlled and typically a list of primitives (slug/id/date range) —
    // serialize so the array itself can stay a fixed-length dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, reloadKey, JSON.stringify(deps)]);

  return { data, loading, error, refetch, setData };
}
