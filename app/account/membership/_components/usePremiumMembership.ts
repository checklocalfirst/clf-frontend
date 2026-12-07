"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { syncPremium, type PremiumMembership } from "@/lib/premium";

/**
 * After paying: "activating" while we poll Stripe (through the API's sync) for the
 * membership to switch on, "slow" if that takes more than POLL_LIMIT tries.
 */
export type Activation = "idle" | "activating" | "slow";

export const POLL_INTERVAL_MS = 1500;
export const POLL_LIMIT = 20;

/**
 * The member's Premium membership, read from Stripe through POST /stripe/premium-user/sync.
 *
 * - Loads when the page opens, so a cancellation made earlier still shows after a reload.
 * - Reloads (quietly) when the tab gets focus again: a membership paid for in another tab
 *   shows as Premium instead of a stale card form.
 * - `startActivation()` after a payment polls until Stripe says Premium, so the page never
 *   waits for the webhook and never offers Premium again in the meantime (QA, Dec 6: it
 *   did, and a second tab paid again).
 */
export function usePremiumMembership({ onActivated }: { onActivated?: () => void } = {}) {
  const token = useToken();
  const [membership, setMembership] = useState<PremiumMembership | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activation, setActivation] = useState<Activation>("idle");
  // Refs as well as state: refresh() reads them without re-creating itself.
  const activationRef = useRef<Activation>("idle");
  const onActivatedRef = useRef(onActivated);
  useEffect(() => {
    onActivatedRef.current = onActivated;
  }, [onActivated]);

  const changeActivation = useCallback((next: Activation) => {
    activationRef.current = next;
    setActivation(next);
  }, []);

  const refresh = useCallback(async (): Promise<PremiumMembership | null> => {
    if (!token) return null;
    try {
      const next = await syncPremium(token);
      setMembership(next);
      setError(null);
      // Whichever read sees it first (a poll, or the tab getting focus) finishes activation.
      if (next.is_premium && activationRef.current !== "idle") {
        changeActivation("idle");
        onActivatedRef.current?.();
      }
      return next;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : ERROR_MESSAGES.generic);
      return null;
    }
  }, [token, changeActivation]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- a fetch: state is only set once the API answers
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const onReturn = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", onReturn);
    document.addEventListener("visibilitychange", onReturn);
    return () => {
      window.removeEventListener("focus", onReturn);
      document.removeEventListener("visibilitychange", onReturn);
    };
  }, [refresh]);

  useEffect(() => {
    if (activation !== "activating") return;
    let cancelled = false;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async () => {
      polls += 1;
      const next = await refresh();
      if (cancelled || next?.is_premium) return;
      if (polls >= POLL_LIMIT) changeActivation("slow");
      else timer = setTimeout(poll, POLL_INTERVAL_MS);
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activation, refresh, changeActivation]);

  const startActivation = useCallback(() => changeActivation("activating"), [changeActivation]);

  return {
    membership,
    loading: membership === null && error === null,
    error,
    refresh,
    setMembership,
    activation,
    startActivation,
  };
}
