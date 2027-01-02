// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { AuthUser } from "@/lib/auth";
import Footer from "./Footer";

const auth = vi.hoisted(() => ({ user: null as AuthUser | null }));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  useAuth: () => ({ user: auth.user, loading: false }),
}));

afterEach(() => {
  cleanup();
  auth.user = null;
});

const signedIn = (accountType: AuthUser["accountType"]): AuthUser => ({
  user_id: "u1",
  email: "person@example.com",
  accountType,
  access_token: "at",
});

const links = (name: string) => screen.queryAllByRole("link", { name });

describe("Footer", () => {
  it("offers businesses signup, login and dashboard when signed out", () => {
    render(<Footer />);
    expect(links("Add Your Business")).toHaveLength(1);
    expect(links("Business Login")).toHaveLength(1);
    expect(links("Dashboard")).toHaveLength(1);
  });

  it("leaves the business links out for shoppers, who'd only be bounced to their account", () => {
    auth.user = signedIn("user");
    render(<Footer />);
    expect(screen.queryAllByText("For Businesses")).toHaveLength(0);
    expect(links("Business Login")).toHaveLength(0);
  });

  it("gives owners just their dashboard", () => {
    auth.user = signedIn("business");
    render(<Footer />);
    expect(links("Add Your Business")).toHaveLength(0);
    expect(links("Dashboard").map((a) => a.getAttribute("href"))).toEqual(["/dashboard"]);
  });

  it("offers a free account only to people who aren't signed in", () => {
    render(<Footer />);
    expect(links("Create a free account").map((a) => a.getAttribute("href"))).toEqual(["/signup"]);
    cleanup();
    auth.user = signedIn("user");
    render(<Footer />);
    expect(links("Create a free account")).toHaveLength(0);
    expect(screen.queryByText("Save Your Favorites")).toBeNull();
  });
});
