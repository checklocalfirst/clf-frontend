import { apiFetch } from "../api";

/** The most our storage takes for one file. The API checks it too. */
const MAX_MB = 50;
const TYPES = ["video/mp4", "video/quicktime"];

/** Why a video can't be used, in words for the person who chose it. */
export class VideoError extends Error {}

/** A video for a planned reel. `url` stops working after a day. */
export interface ReelVideo {
  path: string;
  url: string;
  seconds: number | null;
}

/** What's wrong with a chosen file before it's sent; null when it can be used. */
export function videoProblem(file: Pick<File, "type" | "size">): string | null {
  if (!TYPES.includes(file.type)) return "Choose a video saved as MP4 or MOV.";
  if (file.size > MAX_MB * 1024 * 1024) {
    return `This video is ${Math.ceil(file.size / 1024 / 1024)} MB, and the most we can take is ${MAX_MB} MB. Save it again at 1080p, or make it a little shorter.`;
  }
  return null;
}

/** How long it is; null when this browser can't read it, which some iPhone videos do outside Safari. */
function readSeconds(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    const finish = (seconds: number | null) => {
      clearTimeout(timer);
      resolve(seconds && Number.isFinite(seconds) ? Math.round(seconds * 10) / 10 : null);
    };
    const timer = setTimeout(() => finish(null), 10_000);
    video.preload = "metadata";
    video.onloadedmetadata = () => finish(video.duration);
    video.onerror = () => finish(null);
    video.src = url;
  });
}

/** Sends the file straight to storage. XMLHttpRequest, because fetch can't say how far along it is. */
function send(address: string, file: File, onProgress: (percent: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const failed = () => reject(new VideoError("The video didn't finish uploading. Check your connection and try again."));
    const request = new XMLHttpRequest();
    request.open("PUT", address);
    request.setRequestHeader("Content-Type", file.type);
    request.upload.onprogress = ({ loaded, total }) => onProgress(Math.round((loaded / total) * 100));
    request.onload = () => (request.status >= 200 && request.status < 300 ? resolve() : failed());
    request.onerror = failed;
    request.send(file);
  });
}

/** Uploads a video for a reel. It's kept once a post is saved with it, and cleared away otherwise. */
export async function uploadReelVideo(token: string, file: File, onProgress: (percent: number) => void): Promise<ReelVideo> {
  const problem = videoProblem(file);
  if (problem) throw new VideoError(problem);
  const url = URL.createObjectURL(file);
  try {
    const seconds = await readSeconds(url);
    const { path, upload_url } = await apiFetch<{ path: string; upload_url: string }>("/team/social/videos", {
      method: "POST",
      token,
      body: JSON.stringify({ type: file.type, size: file.size }),
    });
    await send(upload_url, file, onProgress);
    return { path, url, seconds };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}
