"use client";

import { useState } from "react";
import { updateListing } from "@/lib/listing/owner";
import SwitchRow from "../ui/SwitchRow";
import { useWizard } from "../wizard/WizardContext";

/**
 * "More than one owner": the listing then says "Meet the owners" (API 059). Saves as soon
 * as it's flipped. If the save fails it flips back and says what to do.
 */
export default function MultipleOwnersSwitch() {
  const { listing, token, refresh } = useWizard();
  const [checked, setChecked] = useState(!!listing.multiple_owners);
  const [problem, setProblem] = useState<string | null>(null);

  async function change(next: boolean) {
    setChecked(next);
    setProblem(null);
    try {
      await updateListing(token, listing.slug, { multiple_owners: next });
      await refresh();
    } catch {
      setChecked(!next);
      setProblem("That didn't save. Check your connection and flip the switch again.");
    }
  }

  return (
    <div className="flex flex-col gap-1">
      <SwitchRow
        label="This business has more than one owner"
        detail={'Your listing will say "Meet the owners" instead of "Meet the owner".'}
        checked={checked}
        onChange={change}
      />
      {problem && (
        <p role="alert" className="font-body text-[12px] text-[#b3261e]">
          {problem}
        </p>
      )}
    </div>
  );
}
