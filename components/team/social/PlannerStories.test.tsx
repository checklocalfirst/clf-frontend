// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import { todayInReno, type SocialBusiness } from "@/lib/team/socialPlanner";
import PlannerStories from "./PlannerStories";

vi.mock("@/lib/scriptFont", () => ({ satisfy: { className: "script" } }));
const mocks = vi.hoisted(() => ({ listStories: vi.fn(), logStory: vi.fn(), removeStory: vi.fn(), listPosts: vi.fn(), error: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { user_id: "u1", access_token: "token" } }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: vi.fn(), error: mocks.error }) }));
vi.mock("@/lib/team/stories", async (original) => ({ ...(await original<object>()), listStories: mocks.listStories, logStory: mocks.logStory, removeStory: mocks.removeStory }));
vi.mock("@/lib/team/socialPlanner", async (original) => ({ ...(await original<object>()), listPosts: mocks.listPosts }));

const shop = (id: number, name: string, extra: Partial<SocialBusiness> = {}): SocialBusiness => ({
  id, name, slug: name, city: null, neighborhood: null, address_label: null, description: null, about_owner: null, instagram_url: `https://instagram.com/shop${id}`, premium: true, last_featured: null, features: 0, photos: [], ...extra,
});
const today = todayInReno();

beforeEach(() => {
  mocks.listStories.mockResolvedValue([]);
  mocks.listPosts.mockResolvedValue([]);
  mocks.logStory.mockResolvedValue(undefined);
  mocks.removeStory.mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

const open = async () => {
  render(<PlannerStories month="2026-12" businesses={[shop(1, "Elm Books"), shop(2, "Fig Cafe", { instagram_url: null }), shop(3, "Oak Yoga", { premium: false })]} businessesError={null} reloadBusinesses={vi.fn()} />);
  await screen.findByRole("status");
};

describe("PlannerStories", () => {
  it("ticks off a reshare and shows the new count", async () => {
    await open();
    expect(screen.getByRole("status").textContent).toContain("0 stories today");
    expect(screen.getByRole("link", { name: "@shop1" }).getAttribute("href")).toBe("https://www.instagram.com/shop1/");
    expect(screen.getByText("No Instagram link on their listing")).toBeTruthy();
    // On Basic: never reshared, and not a place to make a story about.
    expect(screen.queryByText("Oak Yoga")).toBeNull();

    mocks.listStories.mockResolvedValue([{ id: 9, story_date: today, kind: "reshare", business_id: 1, post_id: null }]);
    fireEvent.click(screen.getByRole("checkbox", { name: "Elm Books: on our story today" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("1 story today"));
    expect(mocks.logStory).toHaveBeenCalledWith("token", { kind: "reshare", business_id: 1 });

    fireEvent.click(screen.getByRole("checkbox", { name: "Elm Books: on our story today" }));
    await waitFor(() => expect(mocks.removeStory).toHaveBeenCalledWith("token", 9));
  });

  it("finds a business by name, past the first ten", async () => {
    const many = Array.from({ length: 12 }, (_, index) => shop(index + 1, `Shop ${String(index + 1).padStart(2, "0")}`));
    render(<PlannerStories month="2026-12" businesses={[...many, shop(20, "Zed's Café"), shop(21, "Fig Cafe", { instagram_url: null })]} businessesError={null} reloadBusinesses={vi.fn()} />);
    const search = await screen.findByLabelText("Find a business");
    expect(screen.queryByRole("checkbox", { name: "Zed's Café: on our story today" })).toBeNull();

    fireEvent.change(search, { target: { value: "zeds cafe" } });
    expect(screen.getByRole("checkbox", { name: "Zed's Café: on our story today" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Shop 01: on our story today" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();

    fireEvent.change(search, { target: { value: "fig" } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Fig Cafe: on our story today" }));
    await waitFor(() => expect(mocks.logStory).toHaveBeenCalledWith("token", { kind: "reshare", business_id: 21 }));
    expect(screen.queryByText(/No Premium member has that name/)).toBeNull();

    fireEvent.change(search, { target: { value: "nobody" } });
    expect(screen.getByText(/No Premium member has that name/)).toBeTruthy();

    fireEvent.change(search, { target: { value: "" } });
    expect(screen.getByRole("checkbox", { name: "Shop 01: on our story today" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Show all 14" })).toBeTruthy();
  });

  it("offers today's own posts and counts out and about ones", async () => {
    const post = { id: 5, post_date: today, format: "carousel", platforms: ["instagram"], title: "Elm Books spotlight", status: "posted", photos: [], cover_url: null };
    mocks.listPosts.mockResolvedValue([post, { ...post, id: 6, title: "An idea", post_date: null }]);
    await open();
    fireEvent.click(await screen.findByRole("checkbox", { name: "Elm Books spotlight: on our story today" }));
    await waitFor(() => expect(mocks.logStory).toHaveBeenCalledWith("token", { kind: "own_post", post_id: 5 }));
    expect(screen.queryByText("An idea")).toBeNull();

    mocks.listStories.mockResolvedValue([{ id: 10, story_date: today, kind: "out_and_about", business_id: 1, post_id: null }]);
    fireEvent.change(screen.getByLabelText("Where were you?"), { target: { value: "1" } });
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Count this story" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Count this story" }));
    await waitFor(() => expect(mocks.logStory).toHaveBeenCalledWith("token", { kind: "out_and_about", business_id: 1 }));
    expect(within(screen.getByRole("region", { name: "3. Out and About" })).getByRole("button", { name: "Remove the story from Elm Books" })).toBeTruthy();
  });

  it("counts a post of ours that isn't planned for today, past ten stories, and takes it back", async () => {
    mocks.listStories.mockResolvedValue(Array.from({ length: 11 }, (_, i) => ({ id: i + 1, story_date: today, kind: i ? "out_and_about" : "own_post", business_id: null, post_id: null })));
    await open();
    expect(screen.getByRole("status").textContent).toContain("11 stories today");
    fireEvent.click(screen.getByRole("button", { name: "Count our post" }));
    await waitFor(() => expect(mocks.logStory).toHaveBeenCalledWith("token", { kind: "own_post" }));
    await waitFor(() => expect(screen.getByRole<HTMLButtonElement>("button", { name: "Remove another post of ours" }).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Remove another post of ours" }));
    await waitFor(() => expect(mocks.removeStory).toHaveBeenCalledWith("token", 1));
  });

  it("says so when a tick doesn't save", async () => {
    mocks.logStory.mockRejectedValue(new ApiError(400, "This business isn't live on the website."));
    await open();
    fireEvent.click(screen.getByRole("checkbox", { name: "Elm Books: on our story today" }));
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith("This business isn't live on the website."));
  });
});
