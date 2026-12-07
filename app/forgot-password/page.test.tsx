// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { rememberEmailForNewLink } from "@/app/reset-password/password";
import ForgotPasswordPage from "./page";

vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
});

describe("/forgot-password", () => {
  it("starts with the email handed over by the reset page (never from the URL)", async () => {
    rememberEmailForNewLink(" Owner@Example.com ");
    render(<ForgotPasswordPage />);
    await waitFor(() => expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("owner@example.com"));
  });

  it("starts empty otherwise", () => {
    render(<ForgotPasswordPage />);
    expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("");
  });
});
