// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AuthProvider } from "@/lib/auth";
import { ERROR_MESSAGES } from "@/lib/api";
import { writeSession } from "@/lib/session";
import LoginPage from "./page";

const nav = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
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
  fireEvent.click(screen.getByRole("button", { name: "Log In" }));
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

describe("LoginPage: problems", () => {
  const submit = () => fireEvent.click(screen.getByRole("button", { name: "Log In" }));
  const fill = (email: string, password: string) => {
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: email } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: password } });
  };
  const answer = (status: number, body: object) => {
    const fetchMock = vi.fn(async () => Response.json(body, { status }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  it("marks the email box when it isn't an email, keeps what was typed, and sends nothing", async () => {
    const fetchMock = answer(200, { success: true, data: member });
    renderLoginAt("/login");
    fill("member@example", "not-a-real-password");
    submit();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(ERROR_MESSAGES.validation);
    const emailBox = screen.getByLabelText("Email");
    expect(emailBox.getAttribute("aria-invalid")).toBe("true");
    await waitFor(() => expect(document.activeElement).toBe(emailBox));
    expect(emailBox).toHaveProperty("value", "member@example");
    expect(screen.getByLabelText("Password")).toHaveProperty("value", "not-a-real-password");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("asks for both when both are blank", async () => {
    renderLoginAt("/login");
    submit();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("Email: Enter your email address.");
    expect(alert.textContent).toContain("Password: Enter your password.");
    expect(screen.getByLabelText("Password").getAttribute("aria-invalid")).toBe("true");
  });

  it("says a wrong email or password plainly, without saying which, and keeps the email", async () => {
    answer(401, { success: false, error: "Invalid login credentials", code: "UNAUTHENTICATED" });
    renderLoginAt("/login");
    fill("member@example.com", "wrong-password");
    submit();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("That email and password don't match. Try again, or reset your password.");
    await waitFor(() => expect(document.activeElement).toBe(alert));
    expect(screen.getByLabelText("Email")).toHaveProperty("value", "member@example.com");
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBeNull();
    expect(destinations()).toEqual([]);
  });

  it("marks the field the API names", async () => {
    answer(400, { success: false, error: "Validation failed", code: "VALIDATION_FAILED", fields: { email: "Enter a valid email address." } });
    renderLoginAt("/login");
    fill("member@example.com", "pw");
    submit();
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Email").getAttribute("aria-invalid")).toBe("true");
  });

  it("asks people to slow down after too many tries", async () => {
    answer(429, { success: false, error: "Too many requests", code: "RATE_LIMITED" });
    renderLoginAt("/login");
    fill("member@example.com", "pw");
    submit();
    expect((await screen.findByRole("alert")).textContent).toBe(ERROR_MESSAGES.rateLimited);
  });

  it("still says the session expired", async () => {
    renderLoginAt("/login?expired=1");
    expect(await screen.findByText("Your session expired — log back in to continue.")).toBeTruthy();
  });
});
