// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import ListingWizard from "./ListingWizard";

// The wizard's frame around each step: the way back, and what it says about saving.

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useToken: () => "owner-token",
  useAuth: () => ({ user: { user_id: "owner-1", access_token: "owner-token" } }),
}));
vi.mock("@/components/dashboard/BusinessContext", () => ({
  useBusiness: () => ({
    business: { id: 1, slug: "juniper-lane", name: "Juniper Lane", business_tier: "basic", status: "pending" },
    setBusiness: vi.fn(),
    refetch: vi.fn(),
  }),
}));

afterEach(cleanup);

describe("ListingWizard", () => {
  it("links back to the dashboard and says progress is saved, as a full sentence", () => {
    render(
      <ToastProvider>
        <ListingWizard step="about" />
      </ToastProvider>
    );
    expect(screen.getByRole("link", { name: "← Dashboard" }).getAttribute("href")).toBe("/dashboard");
    expect(screen.getByText("Your progress is saved as you continue.")).toBeTruthy();
  });
});
