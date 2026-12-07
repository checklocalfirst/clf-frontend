// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import type { IncompleteListing } from "@/lib/admin/needsAttention";
import IncompleteListingsTab from "./IncompleteListingsTab";

vi.mock("@/lib/auth", () => ({ useToken: () => "admin-token" }));

afterEach(cleanup);

const row: IncompleteListing = {
  business_id: 10,
  name: "Sierra Bakes",
  slug: "sierra-bakes",
  status: "pending",
  billing_status: "active",
  owner: { user_id: "u1", first_name: "Jo", last_name: "Lee", email: "jo@example.com" },
  last_sign_in_at: null,
  percent: 40,
  missing: ["Hours", "Photos"],
  last_reminder_at: null,
};

describe("IncompleteListingsTab", () => {
  it("shows what's missing right after the business, so it's visible on a phone", () => {
    render(
      <ToastProvider>
        <IncompleteListingsTab rows={[row]} onSent={vi.fn()} />
      </ToastProvider>
    );
    const headers = screen.getAllByRole("columnheader").map((th) => th.textContent);
    expect(headers.slice(0, 4)).toEqual(["Select", "Business", "Missing", "Complete"]);
    expect(screen.getByText("Hours, Photos")).toBeTruthy();
  });
});
