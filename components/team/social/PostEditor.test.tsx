// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import type { PostingMode, SocialBusiness, SocialPost } from "@/lib/team/socialPlanner";
import { VideoError } from "@/lib/team/socialVideo";
import PostEditor from "./PostEditor";

const mocks = vi.hoisted(() => ({
  accountType: "team" as string,
  replace: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  createPost: vi.fn(),
  updatePost: vi.fn(),
  setPostStatus: vi.fn(),
  uploadReelVideo: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: mocks.replace }) }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token", useAuth: () => ({ user: { accountType: mocks.accountType } }) }));
vi.mock("@/components/dashboard/ToastProvider", () => ({ useToast: () => ({ success: mocks.success, error: mocks.error }) }));
vi.mock("@/lib/team/socialVideo", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/team/socialVideo")>()),
  uploadReelVideo: mocks.uploadReelVideo,
}));
vi.mock("@/lib/team/socialPlanner", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/team/socialPlanner")>()),
  createPost: mocks.createPost,
  updatePost: mocks.updatePost,
  setPostStatus: mocks.setPostStatus,
}));

const shop: SocialBusiness = {
  id: 1,
  name: "Elm Books",
  slug: "elm-books",
  city: "Reno",
  neighborhood: null,
  address_label: null,
  description: "Second-hand books and a reading nook.",
  about_owner: null,
  instagram_url: null,
  premium: true,
  last_featured: null,
  features: 0,
  photos: [11, 12].map((id) => ({ id, url: `/p${id}.webp`, thumb: `/p${id}.webp`, type: "gallery" })),
};

const saved: SocialPost = {
  id: 5,
  post_date: "2026-12-29",
  post_time: "09:00",
  kind: "spotlight",
  format: "carousel",
  platforms: ["instagram"],
  title: "Elm Books: Business spotlight",
  business: { id: 1, name: "Elm Books", live: true },
  caption: "A reading nook.",
  photos: [{ id: 11, url: "/p11.webp" }],
  media_link: null,
  status: "draft",
  review_note: null,
  posted_url: null,
  grid_order: 1,
  instagram_posted_at: null,
  cover_url: null,
  video: null,
  trial_reel: false,
  campaign_id: null,
  evergreen: false,
  auto_post: false,
  publishing: false,
  publish_problem: null,
  publish_note: null,
  facebook_url: null,
  version: 3,
  created_by: "Caitlin",
};

const open = (post: SocialPost | null, onSaved = vi.fn(), posting: PostingMode = "off") => {
  render(<PostEditor post={post} posting={posting} businesses={[shop]} month="2026-12" onSaved={post ? onSaved : undefined} />);
  return onSaved;
};
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const caption = () => screen.getByLabelText("Caption") as HTMLTextAreaElement;

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mocks.accountType = "team";
});

describe("PostEditor", () => {
  it("offers our Reno photos for a post about no business", async () => {
    mocks.createPost.mockResolvedValue(saved);
    render(<PostEditor post={null} start={{ post_date: null, post_time: null, kind: "reno", format: "photo", business_id: null }} businesses={[shop]} generalPhotos={[{ id: -2, url: "/t2.jpg", thumb: "/t2_thumb.jpg" }]} month="2026-12" />);
    press("Photo 1");
    press("Save idea");
    await waitFor(() => expect(mocks.createPost).toHaveBeenCalledWith("token", expect.objectContaining({ business_id: null, photo_ids: [-2] })));
  });

  it("writes a new post from the listing, with photos in the order tapped, and names it", async () => {
    mocks.createPost.mockResolvedValue({ ...saved, version: 1 });
    open(null);
    fireEvent.change(screen.getByLabelText("Business"), { target: { value: "1" } });
    // Choosing the business fills in its photos and words. Tapping puts photo 1 last.
    expect(caption().value).toContain("Second-hand books and a reading nook.");
    press("Photo 1, number 1 in the post");
    press("Photo 1");
    press("Save idea");
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/admin/team/social?post=5&month=2026-12"));
    expect(mocks.createPost.mock.calls[0][1]).toMatchObject({ business_id: 1, photo_ids: [12, 11], title: "Elm Books: Business spotlight", post_date: null });
  });

  it("keeps a person's own words when the business or type changes", () => {
    open(null);
    fireEvent.change(caption(), { target: { value: "My words." } });
    fireEvent.change(screen.getByLabelText("Business"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("What it's about"), { target: { value: "welcome" } });
    expect(caption().value).toBe("My words.");
  });

  it("offers Premium members only, and says so when a planned post's business moved to Basic", () => {
    const basic = { ...shop, id: 2, name: "Quiet Desk", premium: false };
    const view = render(<PostEditor post={null} start={{ post_date: null, post_time: null, kind: "spotlight", format: "carousel", business_id: 2 }} businesses={[shop, basic]} month="2026-12" />);
    const picker = screen.getByLabelText("Business") as HTMLSelectElement;
    expect([...picker.options].map(({ text }) => text)).toEqual(["Choose a business", "Elm Books"]);
    expect(picker.value).toBe("");
    expect(caption().value).toBe("");
    view.unmount();

    render(<PostEditor post={saved} businesses={[{ ...shop, premium: false }]} month="2026-12" onSaved={vi.fn()} />);
    expect(screen.getByText(/Elm Books is on Basic now/)).toBeTruthy();
    expect(screen.getByRole("option", { name: "Elm Books (on Basic)" })).toBeTruthy();
  });

  it("taps hashtags in and out, up to Instagram's 5", () => {
    open({ ...saved, caption: "Books.\n\n#checklocalfirst #one #two #three" });
    press("#renonv");
    expect(caption().value).toBe("Books.\n\n#checklocalfirst #one #two #three #renonv");
    expect((screen.getByRole("button", { name: "#sparksnv" }) as HTMLButtonElement).disabled).toBe(true);
    press("#renonv");
    expect(caption().value).toBe("Books.\n\n#checklocalfirst #one #two #three");
  });

  it("says to add the business as a collaborator, not only tag it, except on Facebook alone or a story", () => {
    open({ ...saved, status: "approved" });
    expect(screen.getAllByText(/as a collaborator\./)).toHaveLength(2);
    cleanup();
    open({ ...saved, status: "approved", platforms: ["facebook"] });
    expect(screen.queryByText(/as a collaborator/)).toBeNull();
    cleanup();
    open({ ...saved, format: "story" });
    expect(screen.queryByText(/as a collaborator/)).toBeNull();
  });

  it("never offers the team an Approve button", () => {
    open({ ...saved, status: "ready" });
    expect(screen.queryByRole("button", { name: /approve/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Ask for changes" })).toBeNull();
  });

  it("saves an admin's edits before approving, so she approves what's on screen", async () => {
    mocks.accountType = "admin";
    mocks.updatePost.mockResolvedValue({ ...saved, status: "ready", version: 4 });
    mocks.setPostStatus.mockResolvedValue({ ...saved, status: "approved", version: 5 });
    const onSaved = open({ ...saved, status: "ready" });
    fireEvent.change(caption(), { target: { value: "Better words." } });
    press("Save and approve");
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith(expect.objectContaining({ status: "approved" })));
    expect(mocks.updatePost).toHaveBeenCalledWith("token", 5, 3, expect.objectContaining({ caption: "Better words." }));
    expect(mocks.setPostStatus).toHaveBeenCalledWith("token", 5, { status: "approved", version: 4 });
  });

  it("asks for approval again when the team changes an approved post", async () => {
    mocks.updatePost.mockResolvedValue({ ...saved, status: "draft", version: 4 });
    mocks.setPostStatus.mockResolvedValue({ ...saved, status: "ready", version: 5 });
    open({ ...saved, status: "approved" });
    fireEvent.change(caption(), { target: { value: "New words." } });
    expect(screen.queryByRole("button", { name: "Mark as posted" })).toBeNull();
    press("Save and send to Tessa");
    await waitFor(() => expect(mocks.setPostStatus).toHaveBeenCalledWith("token", 5, { status: "ready", version: 4 }));
  });

  it("keeps a new post's words when it can't be sent yet, and says what's missing", async () => {
    mocks.createPost.mockResolvedValue({ ...saved, version: 1 });
    mocks.setPostStatus.mockRejectedValue(ApiError.validation({ caption: "Write the caption." }));
    render(<PostEditor post={null} start={{ post_date: "2026-12-29", post_time: null, kind: "info", format: "carousel", business_id: null }} businesses={[shop]} month="2026-12" />);
    press("Send to Tessa");
    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/admin/team/social?post=5&month=2026-12"));
    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("Write the caption."));
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("turns a planned post into an idea, without its time, and asks for a day before approval", async () => {
    mocks.accountType = "admin";
    mocks.updatePost.mockResolvedValue({ ...saved, post_date: null, post_time: null, version: 4 });
    open(saved);
    fireEvent.change(screen.getByLabelText("Day"), { target: { value: "" } });
    expect(screen.queryByRole("button", { name: /approve/i })).toBeNull();
    expect(screen.getByText("To approve it, choose a day.")).toBeTruthy();
    press("Save idea");
    await waitFor(() => expect(mocks.updatePost).toHaveBeenCalledWith("token", 5, 3, expect.objectContaining({ post_date: null, post_time: null })));
  });

  it("starts with no format picked and never offers one photo, except on a post that is one", () => {
    const formats = () => [...(screen.getByLabelText("Format") as HTMLSelectElement).options].map(({ value }) => value);
    open(null);
    expect((screen.getByLabelText("Format") as HTMLSelectElement).value).toBe("undecided");
    expect(formats()).toEqual(["undecided", "carousel", "reel", "story"]);
    cleanup();
    open({ ...saved, format: "photo" });
    expect(formats()).toContain("photo");
  });

  it("makes a new reel a trial first, unless it features a business, who'd miss being a collaborator", async () => {
    mocks.updatePost.mockResolvedValue({ ...saved, version: 4 });
    const trial = () => screen.getByRole("checkbox", { name: /Try it as a trial reel first/ }) as HTMLInputElement;
    open({ ...saved, kind: "info", business: null, photos: [] });
    expect(screen.queryByRole("checkbox", { name: /trial/ })).toBeNull();
    fireEvent.change(screen.getByLabelText("Format"), { target: { value: "reel" } });
    expect(trial().checked).toBe(true);
    press("Save draft");
    await waitFor(() => expect(mocks.updatePost).toHaveBeenCalledWith("token", 5, 3, expect.objectContaining({ format: "reel", trial_reel: true })));
    cleanup();

    open(saved);
    fireEvent.change(screen.getByLabelText("Format"), { target: { value: "reel" } });
    expect(trial().checked).toBe(false);
    expect(screen.getByText(/add them as a collaborator/)).toBeTruthy();
    fireEvent.click(trial());
    expect(screen.queryByText(/add them as a collaborator/)).toBeNull();
  });

  it("shows Tessa's note, and locks a post that's up", () => {
    open({ ...saved, review_note: "Warmer first line, please" });
    expect(screen.getByText("Warmer first line, please")).toBeTruthy();
    cleanup();
    open({ ...saved, status: "posted", posted_url: "https://www.instagram.com/p/abc/" });
    expect(caption().closest("fieldset")?.disabled).toBe(true);
    expect(screen.getByRole("link", { name: "See the post" }).getAttribute("href")).toBe("https://www.instagram.com/p/abc/");
  });

  describe("posting by itself", () => {
    const planned: SocialPost = { ...saved, status: "approved", post_date: "2099-12-29" };
    const auto = (post: SocialPost, posting: PostingMode = "live") => open(post, vi.fn(), posting);

    it("isn't offered until it's connected, or for a story", () => {
      auto(planned, "off");
      expect(screen.queryByRole("button", { name: "Schedule it" })).toBeNull();
      cleanup();
      auto({ ...planned, format: "story" });
      expect(screen.queryByRole("button", { name: "Schedule it" })).toBeNull();
      expect(screen.getByRole("button", { name: "Mark as posted" })).toBeTruthy();
    });

    it("schedules an approved post, and lets a scheduled one come off again", async () => {
      mocks.setPostStatus.mockResolvedValue({ ...planned, status: "scheduled", auto_post: true });
      auto(planned);
      press("Schedule it");
      await waitFor(() => expect(mocks.setPostStatus).toHaveBeenCalledWith("token", 5, { status: "scheduled", version: 3, auto: "at_time" }));
      cleanup();
      auto({ ...planned, status: "scheduled", auto_post: true });
      expect(screen.getByText(/It goes up by itself on Instagram, .* at 9/)).toBeTruthy();
      expect(screen.queryByRole("button", { name: "Schedule it" })).toBeNull();
      press("Take it off the schedule");
      await waitFor(() => expect(mocks.setPostStatus).toHaveBeenLastCalledWith("token", 5, { status: "approved", version: 3 }));
    });

    it("lets Tessa approve and schedule in one tap", async () => {
      mocks.accountType = "admin";
      mocks.setPostStatus.mockResolvedValueOnce({ ...planned, version: 4 }).mockResolvedValueOnce({ ...planned, status: "scheduled", auto_post: true, version: 5 });
      auto({ ...planned, status: "ready" });
      press("Approve and schedule");
      await waitFor(() => expect(mocks.setPostStatus.mock.calls.map(([, , input]) => input)).toEqual([
        { status: "approved", version: 3 },
        { status: "scheduled", version: 4, auto: "at_time" },
      ]));
    });

    it("asks before posting now", async () => {
      mocks.setPostStatus.mockResolvedValue({ ...planned, status: "scheduled", auto_post: true });
      auto(planned);
      press("Post it now");
      expect(mocks.setPostStatus).not.toHaveBeenCalled();
      const [, confirmButton] = screen.getAllByRole("button", { name: "Post it now", hidden: true });
      fireEvent.click(confirmButton);
      await waitFor(() => expect(mocks.setPostStatus).toHaveBeenCalledWith("token", 5, { status: "scheduled", version: 3, auto: "now" }));
    });

    it("says why a post didn't go up, and to look first when it may be up", () => {
      auto({ ...planned, status: "scheduled", auto_post: true, publish_problem: "Meta didn't answer. It may be up, so look before you try again." });
      expect(screen.getByRole("alert").textContent).toContain("Meta didn't answer.");
      press("Try again now");
      expect(screen.getByText("Did you check Instagram?")).toBeTruthy();
    });

    it("locks a post while it goes up, and says when it's only practice", () => {
      auto({ ...planned, status: "scheduled", auto_post: true, publishing: true });
      expect(screen.getByRole("status").textContent).toContain("going up now");
      expect(caption().closest("fieldset")?.disabled).toBe(true);
      expect(screen.queryByRole("button", { name: "Post it now" })).toBeNull();
      cleanup();
      auto(planned, "practice");
      expect(screen.getByText("Practice mode.")).toBeTruthy();
    });

    it("uploads a reel's video, saves it with the post, and schedules it", async () => {
      const video = { path: "a.mp4", url: "blob:a", seconds: 31.2 };
      const upload = Promise.withResolvers<typeof video>();
      mocks.uploadReelVideo.mockReturnValue(upload.promise);
      mocks.updatePost.mockResolvedValue({ ...planned, format: "reel", video, version: 4 });
      const reel: SocialPost = { ...planned, status: "draft", format: "reel", photos: [] };
      auto(reel);
      fireEvent.change(screen.getByLabelText("Choose a video"), { target: { files: [new File(["x"], "reel.mp4", { type: "video/mp4" })] } });
      expect(screen.getByRole("status").textContent).toContain("Uploading");
      expect((screen.getByRole("button", { name: "Send to Tessa" }) as HTMLButtonElement).disabled).toBe(true);
      upload.resolve(video);
      expect(await screen.findByText("31 seconds long")).toBeTruthy();
      press("Save draft");
      await waitFor(() => expect(mocks.updatePost).toHaveBeenCalledWith("token", 5, 3, expect.objectContaining({ video_path: "a.mp4", video_seconds: 31.2 })));
      cleanup();
      auto({ ...reel, status: "approved", video });
      expect(screen.getByRole("button", { name: "Schedule it" })).toBeTruthy();
    });

    it("says why a video can't be used", async () => {
      mocks.uploadReelVideo.mockRejectedValue(new VideoError("This video is 80 MB."));
      auto({ ...planned, format: "reel" });
      fireEvent.change(screen.getByLabelText("Choose a video"), { target: { files: [new File(["x"], "reel.mp4", { type: "video/mp4" })] } });
      expect((await screen.findByRole("alert")).textContent).toBe("This video is 80 MB.");
    });
  });
});
