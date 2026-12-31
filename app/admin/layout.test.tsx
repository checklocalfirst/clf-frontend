// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import AdminLayout from "./layout";

vi.mock("next/font/google", () => ({ IBM_Plex_Sans: () => ({ variable: "font" }) }));

// Every admin page, the Reviews page included, renders inside this layout.
const auth = vi.hoisted(() => ({ user: null as { accountType: string } | null, replace: vi.fn(), pathname: "/admin/reviews" }));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: auth.user, loading: false }),
  accountHomeFor: (type: string) => (type === "business" ? "/dashboard" : "/"),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: auth.replace }), usePathname: () => auth.pathname }));
vi.mock("@/components/dashboard/AdminShell", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  auth.pathname = "/admin/reviews";
});

describe("admin pages are for admins only", () => {
  it("sends a business owner to their dashboard without rendering the page", () => {
    auth.user = { accountType: "business" };
    render(<AdminLayout><p>Reviews</p></AdminLayout>);
    expect(screen.queryByText("Reviews")).toBeNull();
    expect(auth.replace).toHaveBeenCalledWith("/dashboard");
  });

  it("sends a signed-out visitor to log in", () => {
    auth.user = null;
    render(<AdminLayout><p>Reviews</p></AdminLayout>);
    expect(screen.queryByText("Reviews")).toBeNull();
    expect(auth.replace).toHaveBeenCalledWith("/login?next=%2Fadmin%2Freviews");
  });

  it("renders for an admin", () => {
    auth.user = { accountType: "admin" };
    render(<AdminLayout><p>Reviews</p></AdminLayout>);
    expect(screen.getByText("Reviews")).toBeTruthy();
  });
});

describe("team accounts (staff and interns) see only the team pages", () => {
  it("sends a team account from an admin page to Team home without rendering it", () => {
    auth.user = { accountType: "team" };
    render(<AdminLayout><p>Reviews</p></AdminLayout>);
    expect(screen.queryByText("Reviews")).toBeNull();
    expect(auth.replace).toHaveBeenCalledWith("/admin/team");
  });

  it("renders Team home for a team account", () => {
    auth.user = { accountType: "team" };
    auth.pathname = "/admin/team";
    render(<AdminLayout><p>Team home</p></AdminLayout>);
    expect(screen.getByText("Team home")).toBeTruthy();
    expect(auth.replace).not.toHaveBeenCalled();
  });
});
