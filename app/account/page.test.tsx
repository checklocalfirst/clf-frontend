// @vitest-environment jsdom
// /account (Profile): clearing the phone clears it (it used to keep the old number), and
// the page shows the profile as the API saved it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ToastProvider } from "@/components/dashboard/ToastProvider";
import type { AuthUser } from "@/lib/auth";
import type { UserProfile } from "@/lib/users";
import AccountProfilePage from "./page";

const mocks = vi.hoisted(() => ({
  getMe: vi.fn(),
  updateMe: vi.fn(),
  user: { user_id: "member-1", email: "member@example.com", accountType: "user", access_token: "member-token" } as AuthUser,
}));

vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useToken: () => "member-token",
  useAuth: () => ({ user: mocks.user, loading: false }),
}));
vi.mock("@/lib/users", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/users")>()),
  getMe: mocks.getMe,
  updateMe: mocks.updateMe,
}));

const PROFILE: UserProfile = {
  id: "member-1",
  first_name: "Sam",
  last_name: "Lee",
  email: "member@example.com",
  phone: "7755550142",
  account_type: "user",
  created_at: "2026-11-01T00:00:00Z",
  updated_at: "2026-11-01T00:00:00Z",
};

function renderPage() {
  return render(
    <ToastProvider>
      <AccountProfilePage />
    </ToastProvider>
  );
}

beforeEach(() => {
  mocks.getMe.mockResolvedValue(PROFILE);
});

afterEach(cleanup);

describe("/account profile", () => {
  it("clearing the phone sends \"\" and shows it cleared", async () => {
    mocks.updateMe.mockResolvedValue({ ...PROFILE, phone: null });
    renderPage();
    const phone = (await screen.findByLabelText(/phone/i)) as HTMLInputElement;
    expect(phone.value).toBe("(775) 555-0142");

    fireEvent.change(phone, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));

    expect(await screen.findByText("Profile updated.")).toBeTruthy();
    expect(mocks.updateMe).toHaveBeenCalledWith("member-token", { first_name: "Sam", last_name: "Lee", phone: "" });
    expect(phone.value).toBe("");
  });

  it("sends a new phone as 10 digits, and never the sign-in email", async () => {
    mocks.updateMe.mockResolvedValue({ ...PROFILE, phone: "7755550199" });
    renderPage();
    const phone = await screen.findByLabelText(/phone/i);
    fireEvent.change(phone, { target: { value: "775-555-0199" } });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));
    expect(await screen.findByText("Profile updated.")).toBeTruthy();
    expect(mocks.updateMe).toHaveBeenCalledWith("member-token", { first_name: "Sam", last_name: "Lee", phone: "7755550199" });
  });

  it("an incomplete phone is caught on the field before anything is sent", async () => {
    renderPage();
    const phone = await screen.findByLabelText(/phone/i);
    fireEvent.change(phone, { target: { value: "555" } });
    fireEvent.click(screen.getByRole("button", { name: /save changes/i }));
    expect(await screen.findAllByText("Enter a 10-digit US phone number, like (775) 555-0142.")).not.toHaveLength(0);
    expect(mocks.updateMe).not.toHaveBeenCalled();
  });
});
