import { describe, expect, it } from "vitest";
import type { SocialBusiness, SocialPost } from "./socialPlanner";
import { businessIn, EXPORT_MESSAGES, fixText, notYetIn, PAST_POSTS_MAX, readInstagramExport, type PastPost } from "./instagramExport";

/** Files as a browser gives them when a folder is chosen. */
const folder = (files: Record<string, unknown>) =>
  Object.entries(files).map(([path, content]) => {
    const file = new File([typeof content === "string" ? content : JSON.stringify(content)], path.split("/").pop()!);
    Object.defineProperty(file, "webkitRelativePath", { value: path });
    return file;
  });
const ACTIVITY = "instagram-copy/your_instagram_activity/media";
const photo = (uri: string, extra: object = {}) => ({ uri, creation_timestamp: 1_700_000_000, title: "", ...extra });

describe("readInstagramExport", () => {
  it("reads single photos, albums and reels, newest first", async () => {
    const posts = await readInstagramExport(
      folder({
        [`${ACTIVITY}/posts_1.json`]: [
          { media: [photo("media/posts/a.jpg", { title: "Caf\u00c3\u00a9 day" })] },
          { media: [photo("media/posts/b.jpg"), photo("media/posts/c.jpg")], title: "An album", creation_timestamp: 1_700_000_500 },
          { media: [photo("media/posts/d.mp4", { creation_timestamp: 1_700_000_900 })] },
        ],
        // Repeats posts_1.json with parts missing.
        [`${ACTIVITY}/posts.json`]: [{ media: [photo("media/posts/z.jpg", { creation_timestamp: 5 })] }],
        [`${ACTIVITY}/reels.json`]: { ig_reels_media: [{ media: [photo("media/reels/d.mp4", { creation_timestamp: 1_700_000_900, title: "A reel" })] }] },
        [`${ACTIVITY}/stories.json`]: { ig_stories: [photo("media/stories/e.jpg", { creation_timestamp: 9 })] },
        "instagram-copy/media/posts/a.jpg": "picture a",
      })
    );
    expect(posts.map(({ format, caption, postedAt }) => [format, caption, postedAt.getTime() / 1000])).toEqual([
      ["reel", "A reel", 1_700_000_900],
      ["carousel", "An album", 1_700_000_500],
      ["photo", "Café day", 1_700_000_000],
    ]);
    expect(await (await posts[2].media!.read()).text()).toBe("picture a");
    expect(posts[1].media).toBeNull(); // not in the copy
  });

  it("explains what's wrong with a file it can't use", async () => {
    await expect(readInstagramExport(folder({ [`${ACTIVITY}/posts_1.html`]: "<html>", "a/b.html": "" }))).rejects.toThrow(EXPORT_MESSAGES.html);
    await expect(readInstagramExport(folder({ "a/messages.json": "{}", "a/b.json": "{}" }))).rejects.toThrow(EXPORT_MESSAGES.noPosts);
    await expect(readInstagramExport([new File(["x"], "photo.jpg")])).rejects.toThrow(EXPORT_MESSAGES.notAZip);
    await expect(readInstagramExport([new File(["not a zip"], "copy.zip")])).rejects.toThrow(EXPORT_MESSAGES.notAZip);
  });
});

describe("fixText", () => {
  it("puts emoji and accents back together, and leaves good text alone", () => {
    expect(fixText("Say hi \u00f0\u009f\u0091\u008b")).toBe("Say hi 👋");
    for (const text of ["Plain", "Café", "Already 👋 fine"]) expect(fixText(text)).toBe(text);
  });
});

describe("businessIn", () => {
  const shop = (id: number, handle: string) => ({ id, instagram_url: `https://www.instagram.com/${handle}/` }) as SocialBusiness;
  const shops = [shop(1, "elm.books"), shop(2, "elm.books.cafe"), shop(3, "BasinBikes")];

  it("finds the one business a caption tags", () => {
    expect(businessIn("Read more at @elm.books.", shops)?.id).toBe(1);
    expect(businessIn("Ride with @basinbikes!", shops)?.id).toBe(3);
  });

  it("finds none when several are tagged, or none is", () => {
    expect(businessIn("@elm.books and @basinbikes", shops)).toBeNull();
    expect(businessIn("Elm Books is great", shops)).toBeNull();
  });
});

describe("notYetIn", () => {
  it("leaves out what the planner has, and everything past the newest ones", () => {
    const posts = Array.from({ length: PAST_POSTS_MAX + 5 }, (_, i) => ({ postedAt: new Date(2_000_000_000_000 - i * 1000) }) as PastPost);
    const planner = [{ instagram_posted_at: "2033-05-18T03:33:20+00:00" }, { instagram_posted_at: null }] as SocialPost[];
    const missing = notYetIn(planner, posts);
    expect(missing).toHaveLength(PAST_POSTS_MAX - 1);
    expect(missing[0]).toBe(posts[1]);
  });
});
