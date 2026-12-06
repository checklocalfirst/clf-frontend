// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import { DUPLICATE_WARNING, type SignupProblem } from "@/lib/admin/signupProblems";
import { SignupProblemsList } from "./SignupProblemsTab";

vi.mock("@/lib/auth", () => ({ useToken: () => "admin-token" }));

afterEach(cleanup);

function problem(kind: SignupProblem["kind"], email: string, name: string, customer: string): SignupProblem {
  return { kind, email, name, customer_id: customer, plan: "basic", attempts: 2, last_attempt_at: "2026-12-05T12:00:00Z" };
}

const rows = [
  problem("duplicate_active", "pat@example.com", "Pat Doe", "cus_dup"),
  problem("paid_no_account", "sam@example.com", "Sam Roe", "cus_paid"),
  problem("checkout_abandoned", "jordan@example.com", "Jordan Lee", "cus_left"),
];

describe("SignupProblemsList", () => {
  it("flags possible double charges in red, with a Stripe link and no way to email them", () => {
    render(
      <ToastProvider>
        <SignupProblemsList rows={rows} onSent={vi.fn()} />
      </ToastProvider>
    );

    const duplicates = within(screen.getByRole("region", { name: "May be paying twice (1)" }));
    expect(duplicates.getByText(DUPLICATE_WARNING).className).toContain("text-red-700");
    expect(duplicates.queryByRole("checkbox")).toBeNull();
    expect(duplicates.getByRole("link", { name: /Open in Stripe/ }).getAttribute("href")).toContain("customers/cus_dup");

    // Already paying: emailing "finish signing up" could charge them twice, so no checkbox either.
    expect(within(screen.getByRole("region", { name: "Paid, but no account (1)" })).queryByRole("checkbox")).toBeNull();

    // Only people who haven't paid can be selected and emailed.
    expect(screen.getByRole("checkbox", { name: "Select Jordan Lee" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Select Pat Doe" })).toBeNull();
    expect(screen.getByLabelText("Select all (1)")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Send “finish signing up”" })).toBeTruthy();
  });

  it("offers no email at all when every problem is a possible double charge", () => {
    render(
      <ToastProvider>
        <SignupProblemsList rows={[rows[0]]} onSent={vi.fn()} />
      </ToastProvider>
    );
    expect(screen.queryByRole("heading", { name: /finish signing up/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Preview email/ })).toBeNull();
  });
});
