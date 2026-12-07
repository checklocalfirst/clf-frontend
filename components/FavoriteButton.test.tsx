// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import FavoriteButton from "./FavoriteButton";

const auth = vi.hoisted(() => ({ user: { user_id: "u1", access_token: "token-1" } as { user_id: string; access_token: string } | null }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: auth.user, loading: false }) }));
const getFavorites = vi.hoisted(() => vi.fn());
vi.mock("@/lib/favorites", () => ({ getFavorites, addFavorite: vi.fn(), removeFavorite: vi.fn() }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  auth.user = { user_id: "u1", access_token: "token-1" };
});

describe("FavoriteButton", () => {
  it("shows a saved business as saved", async () => {
    getFavorites.mockResolvedValue([{ business_id: 9 }]);
    render(<FavoriteButton businessId={9} slug="juniper" />);
    expect(await screen.findByRole("button", { name: "Remove from favorites" })).toBeTruthy();
    expect(getFavorites).toHaveBeenCalledWith("token-1");
  });

  it("doesn't fetch again when the session refreshes (new token, same person)", async () => {
    getFavorites.mockResolvedValue([]);
    const { rerender } = render(<FavoriteButton businessId={9} slug="juniper" />);
    await screen.findByRole("button", { name: "Save this business" });

    auth.user = { user_id: "u1", access_token: "token-2" };
    rerender(<FavoriteButton businessId={9} slug="juniper" />);
    expect(getFavorites).toHaveBeenCalledTimes(1);

    // Someone else signing in does fetch, with their token.
    auth.user = { user_id: "u2", access_token: "token-3" };
    rerender(<FavoriteButton businessId={9} slug="juniper" />);
    await waitFor(() => expect(getFavorites).toHaveBeenCalledTimes(2));
    expect(getFavorites).toHaveBeenLastCalledWith("token-3");
  });
});
