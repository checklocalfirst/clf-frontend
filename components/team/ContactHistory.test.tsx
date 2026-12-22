// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ContactHistory from "./ContactHistory";

const mocks = vi.hoisted(() => ({ logContact: vi.fn(), readEmail: vi.fn(), removeContact: vi.fn(), refetch: vi.fn(), success: vi.fn(), entries: [] as unknown[] }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: null }) }));
vi.mock("@/lib/useApiResource", () => ({ useApiResource: () => ({ data: mocks.entries, loading: false, error: null, refetch: mocks.refetch }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: mocks.success, error: vi.fn() }) }));
vi.mock("@/lib/team/listingsBoard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/team/listingsBoard")>()),
  logContact: mocks.logContact,
  readEmail: mocks.readEmail,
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

  it("opens the exact words of a website email, and a pasted Gmail email", async () => {
    mocks.entries = [
      { id: 8, source: "team", channel: "email", email_kind: null, note: null, message: "Hi Maria! Could you send a photo?", at: "2026-12-19T20:00:00Z", by: "Tessa", can_remove: true },
      { id: null, source: "website", channel: "email", email_kind: "finish_listing", email_id: 31, can_read: true, subject: "A few steps left", note: null, at: "2026-12-09T18:00:00Z", by: null, can_remove: false },
      { id: null, source: "website", channel: "email", email_kind: "sign_in_link", email_id: 32, can_read: false, subject: null, note: null, at: "2026-12-08T18:00:00Z", by: null, can_remove: false },
    ];
    mocks.readEmail.mockResolvedValue({ subject: "A few steps left", text: "Hi Maria,\n\nHere's what's left." });
    render(<ContactHistory businessId={2} businessName="Basin Bikes" onChanged={vi.fn()} />);
    const buttons = screen.getAllByRole("button", { name: "Read it" });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    expect(screen.getByText("Hi Maria! Could you send a photo?")).toBeTruthy();
    fireEvent.click(buttons[1]);
    await waitFor(() => expect(screen.getByText(/Here's what's left/)).toBeTruthy());
    expect(mocks.readEmail).toHaveBeenCalledWith("token", 2, 31);
    expect(screen.getByText("Subject: A few steps left")).toBeTruthy();
    expect(screen.getByText(/Private \(sign-in link or billing\)/)).toBeTruthy();
  });

  it("sends what was pasted in with the contact", async () => {
    mocks.entries = [];
    mocks.logContact.mockResolvedValue({ id: 9 });
    render(<ContactHistory businessId={2} businessName="Basin Bikes" onChanged={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("What you sent", { exact: false }), { target: { value: "  Hi Maria!  " } });
    fireEvent.click(screen.getByRole("button", { name: "Log contact" }));
    await waitFor(() => expect(mocks.logContact).toHaveBeenCalled());
    expect(mocks.logContact.mock.calls[0][2]).toMatchObject({ message: "Hi Maria!" });
  });
});
