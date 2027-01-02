// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ImageCheckError } from "@/lib/compressImage";
import type { SocialBusiness } from "@/lib/team/socialPlanner";
import PlannerPhotos from "./PlannerPhotos";

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
const mocks = vi.hoisted(() => ({ list: vi.fn(), add: vi.fn(), remove: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { user_id: "u1", access_token: "token" } }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: mocks.success, error: mocks.error }) }));
vi.mock("@/lib/team/teamPhotos", async (original) => ({ ...(await original<object>()), listTeamPhotos: mocks.list, addTeamPhoto: mocks.add, deleteTeamPhoto: mocks.remove }));

const photo = (id: number, type: string) => ({ id, type, url: `/${id}.webp`, thumb: `/${id}_thumb.webp` });
const shop = (id: number, name: string, photos: SocialBusiness["photos"] = []): SocialBusiness => ({
  id, name, slug: name.toLowerCase().replace(" ", "-"), city: null, neighborhood: null, address_label: null, description: null, about_owner: null, instagram_url: null, premium: true, last_featured: null, features: 0, photos,
});
const ours = (id: number, business_id: number | null) => ({ id, business_id, url: `/t${id}.jpg`, thumb: `/t${id}_thumb.jpg` });

beforeEach(() => mocks.list.mockResolvedValue([ours(-3, 1), ours(-2, null)]));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const open = async (album: string | null, waitFor: string) => {
  // Photo -3 comes with the business too; it must not be counted twice.
  render(<PlannerPhotos month="2026-12" album={album} businesses={[shop(2, "Fig Cafe"), shop(1, "Elm Books", [photo(11, "listing"), photo(12, "gallery"), photo(-3, "team")])]} businessesError={null} reloadBusinesses={vi.fn()} />);
  await screen.findByText(waitFor);
};

describe("PlannerPhotos", () => {
  it("has an album for Reno and one for each business, and finds one by name", async () => {
    await open(null, "Elm Books");
    const albums = () => screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(albums()).toEqual(["Reno and general1 photo", "Elm Books3 photos", "Fig Cafe0 photos"]);
    expect(screen.getByRole("link", { name: "Elm Books" }).getAttribute("href")).toBe("/admin/team/social?view=photos&month=2026-12&album=1");
    fireEvent.change(screen.getByLabelText("Find a business"), { target: { value: "fig" } });
    expect(albums()).toEqual(["Fig Cafe0 photos"]);
  });

  it("adds several photos, keeps going past a bad one, and says what went wrong", async () => {
    await open("1", "Photos We Took (1)");
    expect(screen.getByText("On Their Listing (2)")).toBeTruthy();
    mocks.add.mockImplementation(async (_token, file: File) => {
      if (file.name === "bad.jpg") throw new ImageCheckError("This photo is too small.");
      return ours(file.name === "a.jpg" ? -4 : -5, 1);
    });
    fireEvent.change(screen.getByLabelText("Choose photos"), { target: { files: ["a.jpg", "bad.jpg", "c.jpg"].map((name) => new File(["x"], name, { type: "image/jpeg" })) } });
    await screen.findByText("2 of 3 added.");
    expect(screen.getByText("bad.jpg: This photo is too small.")).toBeTruthy();
    expect(mocks.add).toHaveBeenCalledWith("token", expect.any(File), 1);
    expect(screen.getByText("Photos We Took (3)")).toBeTruthy();
  });

  it("deletes our photos after asking, and never a listing's", async () => {
    await open("1", "Photos We Took (1)");
    expect(within(screen.getByRole("list", { name: "Photos on their listing" })).queryByRole("button")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Delete photo 1" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith("token", -3));
    expect(await screen.findByText("Photos We Took (0)")).toBeTruthy();
  });

  it("keeps Reno photos apart, ready for a Reno post", async () => {
    await open("reno", "Photos We Took (1)");
    expect(screen.queryByText(/On their listing/)).toBeNull();
    expect(screen.getByRole("link", { name: "Plan a Reno post" }).getAttribute("href")).toContain("kind=reno");
  });
});
