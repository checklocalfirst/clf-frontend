// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import DiscountRedeemButton from "@/components/DiscountRedeemButton";
import FavoriteButton from "@/components/FavoriteButton";
import TrackedLink from "@/components/TrackedLink";
import ListingPreview from "./ListingPreview";

const trackBusinessEvent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/directory", () => ({ trackBusinessEvent }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: null, loading: false }), useToken: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("the owner's listing preview", () => {
  it("counts no clicks, where the public page does", () => {
    render(
      <>
        <TrackedLink slug="juniper" event="call_click" href="#public">
          Public call
        </TrackedLink>
        <ListingPreview>
          <TrackedLink slug="juniper" event="call_click" href="#preview">
            Preview call
          </TrackedLink>
        </ListingPreview>
      </>
    );
    fireEvent.click(screen.getByText("Preview call"));
    expect(trackBusinessEvent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Public call"));
    expect(trackBusinessEvent).toHaveBeenCalledWith("juniper", "call_click");
  });

  it("shows the save and reveal-code buttons, switched off", () => {
    render(
      <ListingPreview>
        <FavoriteButton businessId={9} slug="juniper" />
        <DiscountRedeemButton slug="juniper" discountId={1} />
      </ListingPreview>
    );
    expect((screen.getByRole("button", { name: "Save this business" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "REVEAL CODE" }) as HTMLButtonElement).disabled).toBe(true);
    expect(trackBusinessEvent).not.toHaveBeenCalled();
  });
});
