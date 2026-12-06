"use client";

import { useState } from "react";
import ChoiceCard from "@/components/listing/ui/ChoiceCard";
import StepActions from "@/components/listing/ui/StepActions";

type Who = "business" | "shopper";

/** Owners carry on; shoppers go to the member signup. */
export default function StartStep({ onBusiness, onShopper }: { onBusiness: () => void; onShopper: () => void }) {
  const [who, setWho] = useState<Who>("business");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (who === "business") onBusiness();
        else onShopper();
      }}
      className="flex flex-col gap-5"
    >
      <div role="group" aria-label="Who are you signing up as?" className="flex flex-col gap-3">
        <ChoiceCard
          selected={who === "business"}
          onSelect={() => setWho("business")}
          title="I own a local business"
          detail="List it on Check Local First"
        />
        <ChoiceCard
          selected={who === "shopper"}
          onSelect={() => setWho("shopper")}
          title="I'm a local shopper"
          detail="Save favorites and get member deals"
        />
      </div>
      <StepActions label="Continue" />
    </form>
  );
}
