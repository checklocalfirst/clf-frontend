// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import type { ChangeLogEntry } from "@/lib/admin/changeLog";
import ChangeLogView from "./ChangeLogView";

const mocks = vi.hoisted(() => ({ getChangeLog: vi.fn(), getCategories: vi.fn() }));

vi.mock("@/lib/auth", () => ({
  useToken: () => "admin-token",
  // useApiResource follows who is signed in.
  useAuth: () => ({ user: { user_id: "admin-1", access_token: "admin-token" } }),
}));
vi.mock("@/lib/admin/changeLog", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin/changeLog")>()),
  getChangeLog: mocks.getChangeLog,
}));
vi.mock("@/lib/directory", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/directory")>()),
  getCategories: mocks.getCategories,
}));

afterEach(cleanup);

const entry = (id: number, action: string, changes: ChangeLogEntry["changes"]): ChangeLogEntry => ({
  id,
  business_id: 10,
  business_name: "Sierra Bakes",
  actor_user_id: null,
  actor_role: "system",
  action: action as ChangeLogEntry["action"],
  entity_id: null,
  changes,
  created_at: "2026-12-06T10:00:00Z",
});

describe("ChangeLogView", () => {
  it("shows actions, fields and values in words, never raw keys or ids", async () => {
    mocks.getCategories.mockResolvedValue([{ id: 4, name: "Bakeries", slug: "bakeries" }, { id: 15, name: "Coffee", slug: "coffee" }]);
    mocks.getChangeLog.mockResolvedValue({
      data: [
        entry(1, "billing_updated", { billing_status: { from: "awaiting_payment", to: "active" } }),
        entry(2, "categories_updated", { primary_category_id: { from: 15, to: 4 } }),
        entry(3, "profile_updated", { show_email: { from: true, to: false } }),
        entry(4, "business_created", { slug: { from: null, to: "sierra-bakes" } }),
        entry(5, "text_edit_published", { description: { from: "Old words", to: "New words" } }),
        { ...entry(6, "service_created", { name: { from: null, to: "decaf" } }), entity_id: 39 },
        { ...entry(7, "service_updated", { name: { from: "coffee", to: "espresso" } }), entity_id: 40 },
      ],
      pagination: { page: 1, limit: 20, total: 7, totalPages: 1 },
    });
    await act(async () => {
      render(<ChangeLogView />);
    });

    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/billing_updated|text_edit_published|primary_category_id|show_email|awaiting_payment|\(empty\)/);
    expect(screen.getByText("Billing updated", { selector: "span" })).toBeTruthy();
    expect(screen.getByText("Wording edit published", { selector: "span" })).toBeTruthy();
    expect(screen.getByText("Main category:").parentElement!.textContent).toBe("Main category: Coffee → Bakeries");
    expect(screen.getByText("Email on listing:").parentElement!.textContent).toBe("Email on listing: Shown → Hidden");
    expect(screen.getByText("Billing:").parentElement!.textContent).toBe("Billing: Awaiting payment → Active");
    expect(screen.getByText("Web address:").parentElement!.textContent).toBe("Web address: set to /businesses/sierra-bakes");
    // Keywords: named by their words, never "Business name", and no raw ids.
    expect(screen.getByText("Keyword added: decaf", { selector: "span" })).toBeTruthy();
    expect(screen.getByText("Keyword:").parentElement!.textContent).toBe("Keyword: coffee → espresso");
    expect(text).not.toMatch(/Business name|service #|#39|#40/);
  });
});
