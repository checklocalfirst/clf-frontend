"use client";

import { useRef, useState } from "react";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { uploadReelVideo, VideoError, type ReelVideo } from "@/lib/team/socialVideo";
import { secondaryButton } from "./shared";

/** The reel's finished video: upload it, watch it, swap it or take it out. */
export default function ReelVideoPicker({
  video,
  error,
  onChange,
  onUploading,
}: {
  video: ReelVideo | null;
  /** From saving the post, e.g. that it's too long for Facebook. */
  error: string | undefined;
  onChange: (video: ReelVideo | null) => void;
  /** So the post isn't saved without a video that's still on its way. */
  onUploading: (uploading: boolean) => void;
}) {
  const token = useToken();
  const input = useRef<HTMLInputElement>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  async function upload(file: File) {
    if (!token) return;
    setProblem(null);
    setPercent(0);
    onUploading(true);
    try {
      onChange(await uploadReelVideo(token, file, setPercent));
    } catch (err) {
      const reason = err instanceof ApiError ? (Object.values(err.fields)[0] ?? err.message) : err instanceof VideoError ? err.message : null;
      setProblem(reason ?? "The video couldn't be uploaded. Please try again.");
    } finally {
      setPercent(null);
      onUploading(false);
    }
  }

  const message = problem ?? error;
  return (
    <section id="post-video_path" tabIndex={-1} aria-label="Video" className="flex flex-col gap-2">
      <h3 className="font-body font-semibold text-[13px] text-[#423926]">Video</h3>
      <p className="font-body text-[13px] text-[#596155]">
        Upload the finished reel, tall like a phone screen, as an MP4 or MOV up to 50 MB. For Facebook, keep it to 90 seconds. Music has to be in the video
        already, because Instagram&apos;s own music can only be added in its app.
      </p>
      {video && (
        <div className="flex flex-wrap items-end gap-4">
          <video src={video.url} controls playsInline preload="metadata" aria-label="The reel's video" className="h-[260px] max-w-full rounded-[8px] bg-black" />
          {video.seconds !== null && <p className="font-body text-[13px] text-[#596155]">{Math.round(video.seconds)} seconds long</p>}
        </div>
      )}
      <input
        ref={input}
        type="file"
        accept="video/mp4,video/quicktime"
        aria-label="Choose a video"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          // So choosing the same file again after a problem still counts as a change.
          e.target.value = "";
          if (file) void upload(file);
        }}
      />
      {percent !== null ? (
        <p role="status" className="font-body text-[14px] text-[#423926]">
          Uploading… {percent}%. Keep this page open.
        </p>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={() => input.current?.click()} className={secondaryButton}>
            {video ? "Use another video" : "Upload the video"}
          </button>
          {video && (
            <button type="button" onClick={() => onChange(null)} className={secondaryButton}>
              Take it out
            </button>
          )}
        </div>
      )}
      {message && (
        <p role="alert" className="font-body text-[12px] text-red-600">
          {message}
        </p>
      )}
    </section>
  );
}
