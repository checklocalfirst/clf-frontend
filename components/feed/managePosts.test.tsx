// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminPosts from "./AdminPosts";
import OwnerPosts from "./OwnerPosts";

const m = vi.hoisted(() => ({
  status: "approved",
  success: vi.fn(),
  getMyPosts: vi.fn(),
  createPost: vi.fn(),
  deleteMyPost: vi.fn(),
  getPostsForAdmin: vi.fn(),
  approvePost: vi.fn(),
  hidePost: vi.fn(),
}));

vi.mock("@/components/dashboard/BusinessContext", () => ({ useBusiness: () => ({ business: { id: 7, slug: "the-nest", name: "The Nest", status: m.status } }) }));
vi.mock("@/lib/auth", () => {
  const user = { user_id: "u1", access_token: "token" };
  return { useToken: () => "token", useAuth: () => ({ user }) };
});
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: m.success, error: () => {} }) }));
vi.mock("@/lib/feed/manage", () => ({ ...m, MAX_CAPTION: 2200 }));
vi.mock("@/lib/compressImage", async (original) => ({
  ...(await original<object>()),
  preparePhotoForUpload: async (file: File) => ({ file, warning: null, details: { width: 800, height: 1000, thumbnail: null, blurDataUrl: null } }),
}));

const post = (over = {}) => ({ id: 1, caption: "Coat weather", status: "pending", review_note: null, posted_at: "2026-12-22T10:00:00Z", created_at: "", photos: [{ url: "https://x.test/a", alt_text: "Coats" }], ...over });

beforeEach(() => {
  vi.clearAllMocks();
  m.status = "approved";
  m.getMyPosts.mockResolvedValue([]);
  URL.createObjectURL = () => "blob:preview";
  URL.revokeObjectURL = () => {};
});
afterEach(cleanup);

describe("owner's Local Feed page", () => {
  it("says what's missing before sending anything", async () => {
    render(<OwnerPosts />);
    fireEvent.click(screen.getByRole("button", { name: "Post it" }));
    expect((await screen.findAllByText(/Choose a photo\./)).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Write a caption\./).length).toBeGreaterThan(0);
    expect(m.createPost).not.toHaveBeenCalled();
  });

  it("sends the photo and words, then starts over", async () => {
    m.createPost.mockResolvedValue(post());
    render(<OwnerPosts />);
    const file = new File(["x"], "coats.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Photo"), { target: { files: [file] } });
    await screen.findByAltText(/Your chosen photo/);
    const caption = screen.getByLabelText("Caption") as HTMLTextAreaElement;
    fireEvent.change(caption, { target: { value: "Coat weather" } });
    fireEvent.click(screen.getByRole("button", { name: "Post it" }));
    await waitFor(() => expect(m.success).toHaveBeenCalledWith(expect.stringMatching(/quick look/)));
    expect(m.createPost).toHaveBeenCalledWith("token", "the-nest", expect.objectContaining({ photo: file, caption: "Coat weather", altText: "" }));
    // The form empties and the list reloads just after the message.
    await waitFor(() => expect(caption.value).toBe(""));
    await waitFor(() => expect(m.getMyPosts).toHaveBeenCalledTimes(2));
  });

  it("shows where a post stands, with our note, and deletes after asking", async () => {
    m.getMyPosts.mockResolvedValue([post({ status: "hidden", review_note: "A bit blurry" })]);
    render(<OwnerPosts />);
    expect(await screen.findByText("Not on the feed")).toBeTruthy();
    expect(screen.getByText(/A bit blurry/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Delete the post/ }));
    expect(m.deleteMyPost).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(m.deleteMyPost).toHaveBeenCalledWith("token", "the-nest", 1));
  });

  it("has no form until the listing is live", () => {
    m.status = "pending";
    render(<OwnerPosts />);
    expect(screen.queryByRole("button", { name: "Post it" })).toBeNull();
    expect(screen.getByText(/as soon as your listing is live/)).toBeTruthy();
  });
});

describe("admin's Local Feed page", () => {
  const business = { id: 7, name: "The Nest", slug: "the-nest" };

  it("puts a waiting post on the feed", async () => {
    m.getPostsForAdmin.mockResolvedValue([{ ...post(), business }]);
    render(<AdminPosts />);
    fireEvent.click(await screen.findByRole("button", { name: "Put the post by The Nest on the feed" }));
    await waitFor(() => expect(m.approvePost).toHaveBeenCalledWith("token", 1));
    expect(m.getPostsForAdmin).toHaveBeenCalledWith("token", "pending");
  });

  it("hides a live one with a note", async () => {
    m.getPostsForAdmin.mockImplementation(async (_t: string, status: string) => (status === "live" ? [{ ...post({ status }), business }] : []));
    render(<AdminPosts />);
    expect(await screen.findByText(/Nothing is waiting/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "On the feed" }));
    fireEvent.click(await screen.findByRole("button", { name: /Take off the feed/ }));
    fireEvent.change(screen.getByLabelText("Note to the owner"), { target: { value: "Blurry" } });
    fireEvent.click(screen.getByRole("button", { name: "Hide this post" }));
    await waitFor(() => expect(m.hidePost).toHaveBeenCalledWith("token", 1, "Blurry"));
  });
});
