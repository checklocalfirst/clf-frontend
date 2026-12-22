"use client";

import { useState, type ChangeEvent } from "react";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { businessIn, coverFor, ExportError, notYetIn, PAST_POSTS_MAX, readInstagramExport } from "@/lib/team/instagramExport";
import { importPastPost, listSocialBusinesses, type SocialPost } from "@/lib/team/socialPlanner";
import { linkClass, secondaryButton } from "./shared";

type Progress =
  | { step: "idle" }
  | { step: "reading" }
  | { step: "saving"; done: number; total: number }
  | { step: "done"; added: number; featured: number; noPicture: number; older: number }
  | { step: "failed"; message: string; added: number };

/** How many are sent at the same time. */
const AT_ONCE = 3;

/**
 * Brings our older Instagram posts into the grid from the copy of our data Instagram gives us.
 * Choosing the same copy again only adds what's missing, so stopping halfway is harmless.
 */
export default function ImportPastPosts({ posts, onDone }: { posts: readonly SocialPost[]; onDone: () => void }) {
  const token = useToken();
  const [open, setOpen] = useState(false);
  const [progress, setProgress] = useState<Progress>({ step: "idle" });
  const busy = progress.step === "reading" || progress.step === "saving";

  async function bringIn(event: ChangeEvent<HTMLInputElement>) {
    const chosen = [...(event.target.files ?? [])];
    event.target.value = ""; // so the same file can be chosen again
    if (!token || chosen.length === 0) return;
    setProgress({ step: "reading" });
    let added = 0;
    try {
      const [found, businesses] = await Promise.all([readInstagramExport(chosen), listSocialBusinesses(token)]);
      const missing = notYetIn(posts, found);
      let done = 0;
      let featured = 0;
      let noPicture = 0;
      setProgress({ step: "saving", done, total: missing.length });

      const queue = missing.values();
      const work = async () => {
        for (const post of queue) {
          const business = businessIn(post.caption, businesses);
          const cover = await coverFor(post);
          const isNew = await importPastPost(token, { posted_at: post.postedAt.toISOString(), format: post.format, caption: post.caption, business_id: business?.id ?? null }, cover);
          if (isNew) {
            added++;
            if (business) featured++;
            if (!cover) noPicture++;
          }
          setProgress({ step: "saving", done: ++done, total: missing.length });
        }
      };
      const results = await Promise.allSettled(Array.from({ length: AT_ONCE }, work));
      const failed = results.find((result) => result.status === "rejected");
      if (failed) throw failed.reason;
      setProgress({ step: "done", added, featured, noPicture, older: Math.max(0, found.length - PAST_POSTS_MAX) });
    } catch (err) {
      const message = err instanceof ExportError || err instanceof ApiError ? err.message : "Something went wrong while reading that file. Choose it again to carry on where it stopped.";
      setProgress({ step: "failed", message, added });
    }
    if (added > 0) onDone();
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${linkClass} w-fit cursor-pointer font-body text-[14px]`}>
        Bring in posts already on Instagram
      </button>
    );
  }

  return (
    <section aria-labelledby="import-title" className="flex max-w-[720px] flex-col gap-3 rounded-[16px] border border-[#dbe0d9] bg-white p-5 font-body text-[14px] text-[#423926]">
      <h3 id="import-title" className="font-display font-bold text-[16px]">
        Bring in posts already on Instagram
      </h3>
      <p>
        First get a copy of our posts from Instagram. On a computer, open Settings, then Accounts Center, Your information and permissions, and Export your
        information. Export to your device, with only posts and reels ticked, all dates, and <strong>JSON</strong> as the format. Instagram emails you when it&apos;s ready.
      </p>
      <p>Then choose the zip file here, without opening it. Only our posts and reels are read, never messages.</p>
      <div className="flex flex-wrap items-center gap-4">
        <label className={`${secondaryButton} ${busy ? "cursor-not-allowed opacity-60" : ""} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2c4a34]`}>
          Choose the zip file
          <input type="file" accept=".zip,application/zip" multiple disabled={busy} onChange={bringIn} className="sr-only" />
        </label>
        {/* Safari unzips downloads by itself, which leaves a folder. */}
        <label className={`${linkClass} ${busy ? "cursor-not-allowed opacity-60" : "cursor-pointer"} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#2c4a34]`}>
          It&apos;s already a folder
          <input type="file" {...{ webkitdirectory: "" }} multiple disabled={busy} onChange={bringIn} className="sr-only" />
        </label>
      </div>
      <Status progress={progress} />
    </section>
  );
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function Status({ progress }: { progress: Progress }) {
  if (progress.step === "failed") {
    return (
      <p role="alert" className="text-red-700">
        {progress.message}
        {progress.added > 0 && ` ${count(progress.added, "post")} came in before it stopped.`}
      </p>
    );
  }
  return (
    <div role="status" className="flex flex-col gap-2">
      {progress.step === "reading" && <p>Reading the file…</p>}
      {progress.step === "saving" && progress.total > 0 && (
        <>
          <p>
            Bringing in {progress.done} of {progress.total}. Keep this page open.
          </p>
          <progress value={progress.done} max={progress.total} aria-label="Posts brought in" className="w-full accent-[#2c4a34]" />
        </>
      )}
      {progress.step === "done" && (
        <p>
          <strong>{progress.added === 0 ? "Everything in that file was already here." : `Done. ${count(progress.added, "post")} brought in.`}</strong>
          {progress.featured > 0 && ` ${count(progress.featured, "post")} tagged one of our businesses, so ${progress.featured === 1 ? "it counts as a past feature" : "they count as past features"}.`}
          {progress.noPicture > 0 && ` ${count(progress.noPicture, "post")} came in without a picture, because this browser couldn't open the photo or video.`}
          {progress.older > 0 && ` We kept to the newest ${PAST_POSTS_MAX}, so ${count(progress.older, "older one")} stayed out.`}
        </p>
      )}
    </div>
  );
}
