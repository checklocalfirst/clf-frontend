// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import ResetPasswordForm from "./ResetPasswordForm";

const router = { push: vi.fn(), replace: vi.fn() };
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const resetPassword = vi.fn();
const rememberEmailForNewLink = vi.fn();
vi.mock("./password", () => ({
  resetPassword: (...args: unknown[]) => resetPassword(...args),
  rememberEmailForNewLink: (...args: unknown[]) => rememberEmailForNewLink(...args),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  window.localStorage.clear();
});

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const SESSION = { access_token: "a", refresh_token: "r", expires_at: 2_000_000_000, user: { id: "u1", email: "jordan@example.com", accountType: "business" } };

describe("ResetPasswordForm", () => {
  it("doesn't verify the link when the page opens", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<ResetPasswordForm tokenHash="pkce_abc" />);
    // Give any effect a chance to run.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(resetPassword).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
    // The link only needs the new password.
    expect(screen.queryByLabelText("Email")).toBeNull();
    expect(screen.queryByLabelText("Code from the email")).toBeNull();
  });

  it("verifies on submit, signs in and goes to the account's home", async () => {
    resetPassword.mockResolvedValue(SESSION);
    render(<ResetPasswordForm tokenHash="pkce_abc" />);
    type("New password", "correct horse");
    type("Confirm new password", "correct horse");
    fireEvent.click(screen.getByRole("button", { name: "Set new password" }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/dashboard"));
    expect(resetPassword).toHaveBeenCalledWith("correct horse", { token_hash: "pkce_abc" });
  });

  it("checks the passwords match before sending anything", async () => {
    render(<ResetPasswordForm tokenHash="pkce_abc" />);
    type("New password", "correct horse");
    type("Confirm new password", "correct horsf");
    fireEvent.click(screen.getByRole("button", { name: "Set new password" }));
    await screen.findAllByText("The passwords don't match.");
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("without a link, asks for the email and the code too", async () => {
    resetPassword.mockResolvedValue(SESSION);
    render(<ResetPasswordForm tokenHash={null} />);
    type("Email", " Jordan@Example.com ");
    type("Code from the email", "123 456");
    type("New password", "correct horse");
    type("Confirm new password", "correct horse");
    fireEvent.click(screen.getByRole("button", { name: "Set new password" }));

    await waitFor(() =>
      expect(resetPassword).toHaveBeenCalledWith("correct horse", { email: "jordan@example.com", code: "123456" })
    );
  });

  it("refuses a password Supabase would refuse before the link is used up", async () => {
    render(<ResetPasswordForm tokenHash="pkce_abc" />);
    const tooLong = "é".repeat(37); // 37 characters, 74 bytes
    type("New password", tooLong);
    type("Confirm new password", tooLong);
    fireEvent.click(screen.getByRole("button", { name: "Set new password" }));
    await screen.findAllByText("Use a shorter password (72 characters at most).");
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("after too many wrong codes, says so on the code box and offers a new code for that email", async () => {
    const message = "Too many wrong codes for this email. Request a new code, then try again.";
    resetPassword.mockRejectedValue(new ApiError(429, message, { code: "RATE_LIMITED", fields: { code: message } }));
    render(<ResetPasswordForm tokenHash={null} />);
    type("Email", "jordan@example.com");
    type("Code from the email", "11111111");
    type("New password", "correct horse");
    type("Confirm new password", "correct horse");
    fireEvent.click(screen.getByRole("button", { name: "Set new password" }));

    const link = await screen.findByRole("link", { name: "Send me a new link and code" });
    expect(screen.getByLabelText("Code from the email").getAttribute("aria-invalid")).toBe("true");
    fireEvent.click(link);
    expect(rememberEmailForNewLink).toHaveBeenCalledWith("jordan@example.com");
  });

  it("offers a new link when the link or code didn't work (wrong, used or expired)", async () => {
    resetPassword.mockRejectedValue(
      new ApiError(400, "That link or code didn't work. Check the code, or request a new one.", { code: "TOKEN_INVALID" })
    );
    render(<ResetPasswordForm tokenHash="pkce_old" />);
    type("New password", "correct horse");
    type("Confirm new password", "correct horse");
    fireEvent.click(screen.getByRole("button", { name: "Set new password" }));

    const link = await screen.findByRole("link", { name: "Send me a new link and code" });
    expect(link.getAttribute("href")).toBe("/forgot-password");
    expect(screen.getByText("That link or code didn't work. Check the code, or request a new one.")).toBeTruthy();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
