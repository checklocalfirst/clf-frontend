// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import OwnerSection from "./OwnerSection";
import TimelineSection from "./TimelineSection";

afterEach(cleanup);

const PHOTO = "https://example.supabase.co/storage/v1/object/public/business-photos/9/1.jpg";

describe("listing photos' alt text", () => {
  it("names the business the owner's portrait belongs to", () => {
    render(<OwnerSection bio="Short bio." photoUrl={PHOTO} businessName="Juniper Lane" />);
    // Desktop and phone layouts each have the portrait.
    expect(screen.getAllByAltText("Juniper Lane owner").length).toBeGreaterThan(0);
    // No polaroid caption under it any more.
    expect(screen.queryByText(/^MEET (?!THE OWNER)/)).toBeNull();
  });

  it("says Meet the owners, and owners in the alt text, when there is more than one owner", () => {
    render(<OwnerSection bio="Short bio." photoUrl={PHOTO} businessName="Juniper Lane" multipleOwners />);
    expect(screen.getAllByText("Meet the Owners").length).toBeGreaterThan(0);
    expect(screen.queryByText("Meet the Owner")).toBeNull();
    expect(screen.getAllByAltText("Juniper Lane owners").length).toBeGreaterThan(0);
  });

  it("says whose timeline photo it is and when", () => {
    render(
      <TimelineSection
        slug="juniper-lane"
        entries={[{ year: "2019", description: "Opened.", photoUrl: PHOTO }]}
        visitHref={null}
        businessName="Juniper Lane"
      />
    );
    expect(screen.getAllByAltText("Juniper Lane in 2019").length).toBeGreaterThan(0);
  });
});
