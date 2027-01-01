// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readOwnerListing } from "@/lib/listing/types";
import ConditionsCard from "./ConditionsCard";

const { setBusiness, apiFetch, business } = vi.hoisted(() => ({
  setBusiness: vi.fn(),
  apiFetch: vi.fn(),
  business: { id: 9, slug: "juniper-lane", name: "Juniper Lane" },
}));
vi.mock("@/components/dashboard/BusinessContext", () => ({ useBusiness: () => ({ business, setBusiness }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token" }));
vi.mock("@/lib/plexSans", () => ({ ibmPlexSans: { variable: "plex" } }));
vi.mock("@/lib/api", async (original) => ({ ...(await original<typeof import("@/lib/api")>()), apiFetch }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const show = (fields: Record<string, unknown>) =>
  render(<ConditionsCard listing={readOwnerListing({ ...business, ...fields })} />);

describe("ConditionsCard", () => {
  it("shows only when the API says the owner hasn't confirmed", () => {
    expect(show({ conditions_confirmed_at: "2027-01-02T00:00:00Z" }).container.innerHTML).toBe("");
    expect(show({}).container.innerHTML).toBe("");
    show({ conditions_confirmed_at: null });
    expect(screen.getByRole("heading", { name: /confirm your business is local first/ })).toBeTruthy();
  });

  it("needs the box checked, then saves", async () => {
    show({ conditions_confirmed_at: null });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect((await screen.findAllByText(/check this box/)).length).toBeGreaterThan(0);
    expect(apiFetch).not.toHaveBeenCalled();

    const saved = { conditions_confirmed_at: "2027-01-02T00:00:00Z" };
    apiFetch.mockResolvedValue(saved);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => expect(setBusiness).toHaveBeenCalledWith({ ...business, ...saved }));
    expect(apiFetch).toHaveBeenCalledWith("/businesses/juniper-lane/conditions", {
      method: "POST",
      token: "token",
      body: JSON.stringify({ version: "2026-12-31" }),
    });
  });
});
