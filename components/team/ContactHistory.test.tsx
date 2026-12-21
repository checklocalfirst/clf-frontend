// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ContactHistory from "./ContactHistory";

const mocks = vi.hoisted(() => ({ logContact: vi.fn(), removeContact: vi.fn(), refetch: vi.fn(), success: vi.fn(), entries: [] as unknown[] }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: null }) }));
vi.mock("@/lib/useApiResource", () => ({ useApiResource: () => ({ data: mocks.entries, loading: false, error: null, refetch: mocks.refetch }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: mocks.success, error: vi.fn() }) }));
vi.mock("@/lib/team/listingsBoard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/team/listingsBoard")>()),
  logContact: mocks.logContact,
  removeContact: mocks.removeContact,
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ContactHistory", () => {
  it("shows team entries and website emails", () => {
    mocks.entries = [
      { id: 7, source: "team", channel: "instagram", email_kind: null, note: "Asked for a main photo", at: "2026-12-18T20:00:00Z", by: "Caitlin", can_remove: true },
      { id: null, source: "website", channel: "email", email_kind: "finish_listing", note: null, at: "2026-12-09T18:00:00Z", by: null, can_remove: false },
    ];
    render(<ContactHistory businessId={2} businessName="Basin Bikes" onChanged={vi.fn()} />);
    expect(screen.getByText("Instagram DM", { selector: "span" })).toBeTruthy();
    expect(screen.getByText("Asked for a main photo")).toBeTruthy();
    expect(screen.getByText("Website email: Reminder: finish your listing")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Remove" })).toHaveLength(1);
  });

  it("logs an Instagram DM made today", async () => {
    mocks.entries = [];
    mocks.logContact.mockResolvedValue({ id: 9 });
    const onChanged = vi.fn();
    render(<ContactHistory businessId={2} businessName="Basin Bikes" onChanged={onChanged} />);
    fireEvent.change(screen.getByLabelText("Note", { exact: false }), { target: { value: "Asked for a main photo" } });
    fireEvent.click(screen.getByRole("button", { name: "Log contact" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(mocks.logContact).toHaveBeenCalledWith("token", 2, { channel: "instagram", note: "Asked for a main photo", contacted_at: undefined });
    expect(mocks.refetch).toHaveBeenCalled();
  });
});
