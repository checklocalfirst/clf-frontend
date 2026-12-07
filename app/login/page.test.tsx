// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "@/lib/auth";
import { writeSession } from "@/lib/session";
import LoginPage from "./page";

const nav = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav, usePathname: () => "/login" }));
vi.mock("@/components/Header", () => ({ default: () => null }));
vi.mock("@/components/Footer", () => ({ default: () => null }));

const member = { user_id: "member-1", email: "member@example.com", accountType: "user" as const, access_token: "at-1" };

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function renderLoginAt(url: string) {
  window.history.replaceState(null, "", url);
  render(
    <AuthProvider>
      <LoginPage />
    </AuthProvider>
  );
}

/** Every place the page navigated to, push or replace. */
const destinations = () => [...nav.push.mock.calls, ...nav.replace.mock.calls].map(([href]) => href);

async function logIn() {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ success: true, data: member })));
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: member.email } });
  fireEvent.change(screen.getByLabelText("Password"), { target: { value: "not-a-real-password" } });
  fireEvent.click(screen.getByRole("button", { name: "LOG IN" }));
  await waitFor(() => expect(destinations().length).toBeGreaterThan(0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("LoginPage: where it goes after signing in", () => {
  it("goes back to ?next= (and nowhere else) after logging in", async () => {
    renderLoginAt("/login?expired=1&next=%2Faccount%2Ffavorites%3Ftab%3Dsaved");
    await logIn();
    expect(new Set(destinations())).toEqual(new Set(["/account/favorites?tab=saved"]));
  });

  it("goes to the account home when ?next= is missing or points off the site", async () => {
    renderLoginAt("/login?next=%2F.%2F%2Fevil.example");
    await logIn();
    expect(new Set(destinations())).toEqual(new Set(["/account"]));
  });

  it("sends someone already signed in on to ?next=", async () => {
    writeSession(member);
    renderLoginAt("/login?next=%2Fsearch%3Fq%3Dcoffee");
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/search?q=coffee"));
    expect(nav.replace).not.toHaveBeenCalledWith("/account");
  });
});

describe("LoginPage: the Sign up link", () => {
  it("keeps ?next=, so signing up instead still returns there", async () => {
    renderLoginAt("/login?next=%2Fbusinesses%2Fjuniper-lane");
    await waitFor(() =>
      expect(screen.getByRole("link", { name: "Sign up" }).getAttribute("href")).toBe("/signup?next=%2Fbusinesses%2Fjuniper-lane")
    );
  });

  it("is plain /signup without one", async () => {
    renderLoginAt("/login");
    await waitFor(() => expect(screen.getByRole("link", { name: "Sign up" }).getAttribute("href")).toBe("/signup"));
  });
});
