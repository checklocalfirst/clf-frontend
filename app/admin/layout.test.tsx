// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import AdminLayout from "./layout";

// Every admin page, the Reviews page included, renders inside this layout.
const auth = vi.hoisted(() => ({ user: null as { accountType: string } | null, replace: vi.fn() }));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: auth.user, loading: false }),
  accountHomeFor: (type: string) => (type === "business" ? "/dashboard" : "/"),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: auth.replace }), usePathname: () => "/admin/reviews" }));
vi.mock("@/components/dashboard/AdminShell", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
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
