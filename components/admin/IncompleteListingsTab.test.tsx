// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import type { IncompleteListing } from "@/lib/admin/needsAttention";
import IncompleteListingsTab from "./IncompleteListingsTab";

vi.mock("@/lib/auth", () => ({ useToken: () => "admin-token" }));

vi.mock("@/components/team/ContactHistory", () => ({ default: ({ businessId }: { businessId: number }) => <p>History of {businessId}</p> }));
// jsdom has no modal dialogs.
HTMLDialogElement.prototype.showModal = function () { this.open = true; };
HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event("close")); };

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

  it("shows the last contact of any kind, and opens the whole history from it", () => {
    render(
      <ToastProvider>
        <IncompleteListingsTab rows={[{ ...row, last_contact: { channel: "email", at: "2026-12-20T18:00:00Z", source: "team" } }]} onSent={vi.fn()} />
      </ToastProvider>
    );
    const button = screen.getByRole("button", { name: "Sierra Bakes's contact history" });
    expect(button.textContent).toMatch(/^Email, /);
    fireEvent.click(button);
    expect(screen.getByRole("dialog", { name: "Sierra Bakes" }).textContent).toContain("History of 10");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
