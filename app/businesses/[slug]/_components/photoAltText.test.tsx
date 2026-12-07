// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import OwnerSection from "./OwnerSection";
import TimelineSection from "./TimelineSection";

afterEach(cleanup);

const PHOTO = "https://example.supabase.co/storage/v1/object/public/business-photos/9/1.jpg";

describe("listing photos' alt text", () => {
  it("names the business the owner's portrait belongs to", () => {
    render(<OwnerSection bio="Short bio." photoUrl={PHOTO} firstName="Ada" businessName="Juniper Lane" />);
    // Desktop and phone layouts each have the portrait.
    expect(screen.getAllByAltText("Juniper Lane owner").length).toBeGreaterThan(0);
  });

  it("says whose timeline photo it is and when", () => {
    render(
      <TimelineSection
        entries={[{ year: "2019", description: "Opened.", photoUrl: PHOTO }]}
        visitHref={null}
        businessName="Juniper Lane"
      />
    );
    expect(screen.getAllByAltText("Juniper Lane in 2019").length).toBeGreaterThan(0);
  });
});
