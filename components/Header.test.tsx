// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { AuthUser } from "@/lib/auth";
import Header, { MAIN_CONTENT_ID } from "./Header";

const auth = vi.hoisted(() => ({ user: null as AuthUser | null }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useAuth: () => ({ user: auth.user, loading: false, logout: vi.fn() }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

afterEach(() => {
  cleanup();
  auth.user = null;
});

describe("Header", () => {
  it("starts with a skip link to the main content, which lands after the header", () => {
    render(<Header />);
    const skip = screen.getByRole("link", { name: "Skip to main content" });
    expect(skip.getAttribute("href")).toBe(`#${MAIN_CONTENT_ID}`);
    expect(document.getElementById(MAIN_CONTENT_ID)).not.toBeNull();
  });

  it("opens the phone menu as a modal dialog and closes it with Escape, back on the menu button", () => {
    render(<Header />);
    const menuButton = screen.getByRole("button", { name: "Menu" });
    expect(menuButton.getAttribute("aria-expanded")).toBe("false");

    menuButton.focus();
    fireEvent.click(menuButton);
    const dialog = screen.getByRole("dialog", { name: "Menu" });
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(menuButton.getAttribute("aria-expanded")).toBe("true");
    expect(dialog.contains(document.activeElement)).toBe(true);
    // Signed out, joining goes through Membership, so the only button is "Log In" (Tessa, Dec 2026).
    expect(within(dialog).getByRole("link", { name: "Log In" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Sign Up" })).toBeNull();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(menuButton);
  });

  it("closes the Membership dropdown on Escape", () => {
    render(<Header />);
    const membership = screen.getByRole("button", { name: "Membership" });
    fireEvent.click(membership);
    expect(membership.getAttribute("aria-expanded")).toBe("true");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(membership.getAttribute("aria-expanded")).toBe("false");
  });

  it("shows a person icon that leads to log in when signed out", () => {
    render(<Header />);
    expect(screen.getByRole("link", { name: "Log in" }).getAttribute("href")).toBe("/login");
  });
});
