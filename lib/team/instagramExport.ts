/**
 * Our past posts, read from the copy of our data Instagram gives us (Accounts Center,
 * "Export your information", JSON). Everything happens in the browser: only the posts and
 * reels are opened, and messages or anything else in the copy is never read.
 *
 * The copy keeps posts in `your_instagram_activity/media/posts_1.json` (posts_2 and so on
 * when there are many) and reels in `reels.json`. Instagram changes these files now and
 * then, so this accepts a list on its own or inside an object, and skips what it can't use.
 */
import { describePhoto } from "../compressImage";
import { openZip, ZipError } from "../zip";
import { instagramHandle, type SocialBusiness, type SocialPost } from "./socialPlanner";

export interface PastPost {
  postedAt: Date;
  format: "photo" | "carousel" | "reel";
  caption: string;
  /** The first photo or video. Null when the copy doesn't have it. */
  media: { name: string; read: () => Promise<Blob> } | null;
}

/** The most we bring in, newest first. The API takes 200 in 15 minutes. */
export const PAST_POSTS_MAX = 150;

export const EXPORT_MESSAGES = {
  notAZip: "That isn't the zip file from Instagram. Choose the file you downloaded, without opening it first.",
  html: "This copy is in Instagram's web page format, which we can't read. Ask Instagram for another one and choose JSON as the format.",
  noPosts: "We couldn't find any posts in that file. If Instagram gave you more than one file, choose them all together. If not, ask for another copy and make sure posts is ticked.",
} as const;

/** Why the file can't be used, in words for whoever chose it. */
export class ExportError extends Error {}

type Files = Map<string, () => Promise<Blob>>;

const LIST_FILE = /(^|\/)(media|content)\/(posts_\d+|posts|reels(_\d+)?)\.(json|html)$/;
const VIDEO = /\.(mp4|mov|m4v|webm)$/i;

/** Reads the chosen files: the zip or zips, or everything in the folder they were unzipped to. */
export async function readInstagramExport(chosen: readonly File[]): Promise<PastPost[]> {
  const files: Files = new Map();
  const zips = chosen.filter(({ name }) => /\.zip$/i.test(name));
  if (zips.length > 0) {
    try {
      for (const zip of zips) for (const [path, read] of await openZip(zip)) files.set(path, read);
    } catch (err) {
      if (err instanceof ZipError) throw new ExportError(EXPORT_MESSAGES.notAZip);
      throw err;
    }
  } else {
    for (const file of chosen) files.set(file.webkitRelativePath || file.name, async () => file);
  }

  const lists = [...files.keys()].filter((path) => LIST_FILE.test(path) && !path.includes("__MACOSX/"));
  const json = lists.filter((path) => path.endsWith(".json"));
  if (json.length === 0) {
    if (lists.length > 0) throw new ExportError(EXPORT_MESSAGES.html);
    throw new ExportError(zips.length > 0 || chosen.length > 1 ? EXPORT_MESSAGES.noPosts : EXPORT_MESSAGES.notAZip);
  }
  // Newer copies also have a posts.json that repeats posts_1.json with parts missing.
  const numbered = json.some((path) => /\/posts_\d+\.json$/.test(path));

  const posts = new Map<number, PastPost>();
  for (const path of json) {
    if (numbered && path.endsWith("/posts.json")) continue;
    const isReels = /\/reels(_\d+)?\.json$/.test(path);
    for (const entry of listIn(JSON.parse(await (await files.get(path)!()).text()))) {
      const post = readPost(entry, isReels, files);
      // A reel can be in both files; its time says it's the same one.
      if (post && (isReels || !posts.has(post.postedAt.getTime()))) posts.set(post.postedAt.getTime(), post);
    }
  }
  if (posts.size === 0) throw new ExportError(EXPORT_MESSAGES.noPosts);
  return [...posts.values()].sort((a, b) => b.postedAt.getTime() - a.postedAt.getTime());
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** The list itself, or the first list inside: `[…]` or `{ "ig_reels_media": […] }`. */
function listIn(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  return isObject(data) ? (Object.values(data).find(Array.isArray) ?? []) : [];
}

function readPost(entry: unknown, isReels: boolean, files: Files): PastPost | null {
  if (!isObject(entry)) return null;
  const media = (Array.isArray(entry.media) ? entry.media : [entry]).filter(isObject);
  // With one photo, the time and caption are on the photo instead of the post.
  const seconds = Number(entry.creation_timestamp ?? media[0]?.creation_timestamp);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const caption = [entry.title, media[0]?.title].find((title) => typeof title === "string" && title.trim());
  const uri = typeof media[0]?.uri === "string" ? media[0].uri : null;
  const read = uri && fileFor(uri, files);
  return {
    postedAt: new Date(seconds * 1000),
    format: media.length > 1 ? "carousel" : isReels || (uri && VIDEO.test(uri)) ? "reel" : "photo",
    caption: typeof caption === "string" ? fixText(caption).trim() : "",
    media: uri && read ? { name: uri, read } : null,
  };
}

/** The copy may sit inside another folder, so a path also matches the end of a longer one. */
function fileFor(uri: string, files: Files) {
  const exact = files.get(uri);
  if (exact) return exact;
  for (const [path, read] of files) if (path.endsWith(`/${uri}`)) return read;
  return null;
}

/** Instagram writes "é" and emoji as separate bytes ("Ã©"). This puts them back together. */
export function fixText(text: string): string {
  if (!/[\x80-\xff]/.test(text) || /[^\x00-\xff]/.test(text)) return text;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(text, (char) => char.charCodeAt(0)));
  } catch {
    return text;
  }
}

/** Posts the planner doesn't have yet, newest first, up to the most we bring in at once. */
export function notYetIn(planner: readonly SocialPost[], posts: readonly PastPost[]): PastPost[] {
  const known = new Set(planner.flatMap(({ instagram_posted_at }) => (instagram_posted_at ? [Date.parse(instagram_posted_at)] : [])));
  return posts.slice(0, PAST_POSTS_MAX).filter(({ postedAt }) => !known.has(postedAt.getTime()));
}

/** The one live business a caption tags. A post that tags several isn't anyone's spotlight. */
export function businessIn(caption: string, businesses: readonly SocialBusiness[]): SocialBusiness | null {
  const tagged = new Set((caption.toLowerCase().match(/@[a-z0-9._]+/g) ?? []).map((tag) => tag.slice(1).replace(/\.+$/, "")));
  const matches = businesses.filter(({ instagram_url }) => {
    const handle = instagramHandle(instagram_url)?.toLowerCase();
    return handle && tagged.has(handle);
  });
  return matches.length === 1 ? matches[0] : null;
}

/* ── Pictures ─────────────────────────────────────────────────────────── */

const VIDEO_WAIT_MS = 15_000;

/** A small picture of the post for the grid, or null when this browser can't open the file. */
export async function coverFor({ media }: PastPost): Promise<File | null> {
  if (!media) return null;
  try {
    const blob = await media.read();
    const image = VIDEO.test(media.name) ? await frameOf(blob) : new File([blob], media.name.split("/").pop()!, { type: blob.type });
    return image && ((await describePhoto(image))?.thumbnail ?? null);
  } catch {
    return null;
  }
}

/** A still from just after the start of a video, because the copy doesn't include reel covers. */
async function frameOf(blob: Blob): Promise<File | null> {
  const url = URL.createObjectURL(blob);
  const video = document.createElement("video");
  try {
    video.muted = true;
    video.preload = "auto";
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("The video took too long to open")), VIDEO_WAIT_MS);
      video.onloadeddata = () => (video.currentTime = Math.min(1, video.duration / 2 || 0));
      video.onseeked = () => {
        clearTimeout(timer);
        resolve();
      };
      video.onerror = () => {
        clearTimeout(timer);
        reject(new Error("This browser can't play the video"));
      };
      video.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d")?.drawImage(video, 0, 0);
    const still = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    return still && new File([still], "reel.jpg", { type: "image/jpeg" });
  } finally {
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}
