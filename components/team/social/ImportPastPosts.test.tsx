// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ApiError } from "@/lib/api";
import { EXPORT_MESSAGES, ExportError } from "@/lib/team/instagramExport";
import ImportPastPosts from "./ImportPastPosts";

const mocks = vi.hoisted(() => ({ read: vi.fn(), send: vi.fn(), done: vi.fn() }));
vi.mock("@/lib/auth", () => ({ useToken: () => "token" }));
vi.mock("@/lib/team/instagramExport", async (original) => ({ ...(await original<object>()), readInstagramExport: mocks.read, coverFor: async ({ media }: { media: unknown }) => media }));
vi.mock("@/lib/team/socialPlanner", async (original) => ({
  ...(await original<object>()),
  importPastPost: mocks.send,
  listSocialBusinesses: async () => [{ id: 7, instagram_url: "https://instagram.com/elmbooks" }],
}));

const cover = new File(["x"], "cover.jpg");
const past = (day: number, caption = "", media: unknown = cover) => ({ postedAt: new Date(Date.UTC(2026, 0, day)), format: "photo", caption, media });

function choose() {
  render(<ImportPastPosts posts={[]} onDone={mocks.done} />);
  fireEvent.click(screen.getByRole("button", { name: "Bring in posts already on Instagram" }));
  fireEvent.change(screen.getByLabelText("Choose the zip file"), { target: { files: [new File(["x"], "copy.zip")] } });
}

beforeEach(() => {
  mocks.read.mockReset();
  mocks.send.mockReset().mockResolvedValue(true);
  mocks.done.mockReset();
});
afterEach(cleanup);

describe("ImportPastPosts", () => {
  it("sends each post with its picture and the business it tags, then says how it went", async () => {
    mocks.read.mockResolvedValue([past(3, "Hi @elmbooks"), past(2), past(1, "No picture", null)]);
    choose();
    expect(await screen.findByText("Done. 3 posts brought in.")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("1 post tagged one of our businesses, so it counts as a past feature");
    expect(screen.getByRole("status").textContent).toContain("1 post came in without a picture");
    expect(mocks.send).toHaveBeenCalledWith("token", { posted_at: "2026-01-03T00:00:00.000Z", format: "photo", caption: "Hi @elmbooks", business_id: 7 }, cover);
    expect(mocks.done).toHaveBeenCalledOnce();
  });

  it("says what's wrong with the file, and sends nothing", async () => {
    mocks.read.mockRejectedValue(new ExportError(EXPORT_MESSAGES.html));
    choose();
    expect((await screen.findByRole("alert")).textContent).toBe(EXPORT_MESSAGES.html);
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.done).not.toHaveBeenCalled();
  });

  it("keeps what came in when it stops halfway", async () => {
    mocks.read.mockResolvedValue([past(3), past(2)]);
    mocks.send.mockResolvedValueOnce(true).mockRejectedValue(new ApiError(429, "Please wait a few minutes."));
    choose();
    expect((await screen.findByRole("alert")).textContent).toBe("Please wait a few minutes. 1 post came in before it stopped.");
    expect(mocks.done).toHaveBeenCalledOnce();
  });
});
