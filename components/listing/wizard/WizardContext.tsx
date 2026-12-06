"use client";

import { createContext, useContext } from "react";
import type { StepKey } from "@/lib/listing/steps";
import type { OwnerListing } from "@/lib/listing/types";

export interface WizardValue {
  listing: OwnerListing;
  token: string;
  step: StepKey;
  /** Where Continue and "Skip for now" go. */
  nextHref: string;
  backHref: string | null;
  /** Re-reads GET /businesses/me, so completeness and the other steps see a save. */
  refresh: () => Promise<void>;
  /** Call after this step saved: refreshes the listing, then moves to the next step. */
  finish: () => Promise<void>;
}

export const WizardContext = createContext<WizardValue | null>(null);

/** Everything a step needs: the listing, the token and where to go next. */
export function useWizard(): WizardValue {
  const value = useContext(WizardContext);
  if (!value) throw new Error("useWizard must be used inside <ListingWizard>");
  return value;
}
