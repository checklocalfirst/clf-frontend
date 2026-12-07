// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { AuthProvider } from "@/lib/auth";
import { clearSession, writeSession } from "@/lib/session";
import RequireAuth from "./RequireAuth";

const nav = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => "/dashboard/listing/about",
}));

const owner = { user_id: "owner-1", email: "owner@example.com", accountType: "business" as const, access_token: "at-1" };

function renderGate() {
  render(
    <AuthProvider>
      <RequireAuth allow={["business"]}>
        <p>Your listing</p>
      </RequireAuth>
    </AuthProvider>
  );
}

beforeEach(() => {
  window.history.replaceState(null, "", "/dashboard/listing/about?from=checklist");
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.clearAllMocks();
});

describe("RequireAuth", () => {
  it("sends a signed-out visitor to log in, coming back to the same page", async () => {
    renderGate();
    await act(async () => {});
    expect(screen.queryByText("Your listing")).toBeNull();
    expect(nav.replace).toHaveBeenLastCalledWith("/login?next=%2Fdashboard%2Flisting%2Fabout%3Ffrom%3Dchecklist");
  });

  it("keeps expired=1 when the session expires on the page", async () => {
    writeSession(owner);
    renderGate();
    await act(async () => {});
    expect(screen.getByText("Your listing")).toBeTruthy();

    // What apiFetch does when the refresh token is refused too.
    act(() => clearSession("expired"));

    // AuthProvider and RequireAuth both redirect; whichever is last must still say "expired".
    expect(nav.replace).toHaveBeenCalled();
    for (const [href] of nav.replace.mock.calls) {
      expect(href).toBe("/login?expired=1&next=%2Fdashboard%2Flisting%2Fabout%3Ffrom%3Dchecklist");
    }
  });

  it("doesn't say expired after a normal log out", async () => {
    writeSession(owner);
    renderGate();
    await act(async () => {});

    act(() => clearSession("logout"));
    expect(nav.replace).toHaveBeenLastCalledWith("/login?next=%2Fdashboard%2Flisting%2Fabout%3Ffrom%3Dchecklist");
  });
});
