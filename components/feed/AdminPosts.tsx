"use client";

import Link from "next/link";
import { useState } from "react";
import { useToast } from "@/components/dashboard/ToastProvider";
import FormField from "@/components/FormField";
import { ApiError, ERROR_MESSAGES } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { approvePost, getPostsForAdmin, hidePost, type AdminPost, type PostStatus } from "@/lib/feed/manage";
import { useApiResource } from "@/lib/useApiResource";
import PostThumb from "./PostThumb";

const TABS: { status: PostStatus; label: string; empty: string }[] = [
  { status: "pending", label: "Waiting", empty: "Nothing is waiting. You're all caught up." },
  { status: "live", label: "On the feed", empty: "No posts from businesses are on the feed yet." },
  { status: "hidden", label: "Hidden", empty: "No hidden posts." },
];

const primary =
  "bg-[#2c4a34] rounded-[8px] px-5 py-[10px] font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";
const secondary =
  "border border-[#dbe0d9] bg-white rounded-[8px] px-5 py-[10px] font-display font-bold text-[13px] text-[#423926] uppercase hover:border-[#b7a78c] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed";

function PostToReview({ post, onDone }: { post: AdminPost; onDone: (message: string) => void }) {
  const token = useToken();
  const toast = useToast();
  const [hiding, setHiding] = useState(false);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const name = post.business?.name ?? "Check Local First";

  async function run(action: (token: string) => Promise<unknown>, message: string) {
    if (!token) return;
    setSaving(true);
    try {
      await action(token);
      onDone(message);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : ERROR_MESSAGES.generic);
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="flex flex-col sm:flex-row gap-5 bg-white border border-[#dbe0d9] rounded-[16px] p-5">
      <PostThumb post={post} className="w-full max-w-[240px]" />
      <div className="min-w-0 flex-1 flex flex-col gap-3">
        <div>
          <h3 className="font-display font-bold text-[18px] text-[#253022]">
            {post.business ? (
              <Link href={`/admin/businesses/${post.business.id}`} className="hover:underline">{name}</Link>
            ) : (
              name
            )}
          </h3>
          <p className="font-body text-[13px] text-[#596155]">{formatDate(post.posted_at)}</p>
        </div>
        <p className="font-body text-[14px] text-[#423926] whitespace-pre-line break-words">{post.caption}</p>
        {post.review_note && <p className="font-body text-[13px] text-[#596155]">Your note to the owner: {post.review_note}</p>}

        {hiding ? (
          <div className="flex flex-col gap-3">
            <FormField
              as="textarea"
              label="Note to the owner"
              id={`note-${post.id}`}
              hint="Optional. They see it on their dashboard. No email is sent."
              value={note}
              maxLength={1000}
              autoFocus
              onChange={(e) => setNote(e.target.value)}
            />
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={saving} onClick={() => run((t) => hidePost(t, post.id, note), "Post hidden.")} className={primary}>
                {saving ? "Saving..." : "Hide this post"}
              </button>
              <button type="button" disabled={saving} onClick={() => setHiding(false)} className={secondary}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-3">
            {post.status !== "live" && (
              <button
                type="button"
                disabled={saving}
                aria-label={`Put the post by ${name} on the feed`}
                onClick={() => run((t) => approvePost(t, post.id), "It's on the Local Feed. Give it a minute to show.")}
                className={primary}
              >
                {saving ? "Saving..." : "Put on the feed"}
              </button>
            )}
            {post.status !== "hidden" && (
              <button type="button" disabled={saving} aria-label={`${post.status === "live" ? "Take off the feed" : "Don't show"}: post by ${name}`} onClick={() => setHiding(true)} className={secondary}>
                {post.status === "live" ? "Take off the feed" : "Don't show"}
              </button>
            )}
          </div>
        )}
      </div>
    </li>
  );
}

/** Admin: businesses' Local Feed posts. Nothing shows to shoppers until it's put on the feed here. */
export default function AdminPosts() {
  const toast = useToast();
  const [status, setStatus] = useState<PostStatus>("pending");
  // Tagged with its status: after a tab change, the last tab's posts must not show under the new one.
  const { data, loading, error, refetch } = useApiResource(async (t) => ({ status, posts: await getPostsForAdmin(t, status) }), [status]);
  const posts = data?.status === status ? data.posts : null;
  const tab = TABS.find((t) => t.status === status)!;

  return (
    <div className="flex flex-col gap-6 max-w-[820px]">
      <div className="flex flex-col gap-2">
        <h2 className="font-display font-bold text-[24px] text-[#423926]">Local Feed</h2>
        <p className="font-body text-[14px] text-[#596155]">Posts that businesses send in. Shoppers only see the ones you put on the feed.</p>
      </div>

      <div role="group" aria-label="Which posts" className="flex flex-wrap gap-2">
        {TABS.map(({ status: value, label }) => (
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            onClick={() => setStatus(value)}
            className={`px-4 py-2 rounded-full border font-display font-bold text-[12px] uppercase transition-colors cursor-pointer ${
              status === value ? "bg-[#2c4a34] border-[#2c4a34] text-white" : "bg-white border-[#dbe0d9] text-[#423926] hover:border-[#b7a78c]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="font-body text-[14px] text-red-600">{error}</p>}
      {loading && !posts && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {posts?.length === 0 && <p className="font-body text-[14px] text-[#596155]">{tab.empty}</p>}
      {posts && posts.length > 0 && (
        <ul className="flex flex-col gap-4">
          {posts.map((post) => (
            <PostToReview
              key={post.id}
              post={post}
              onDone={(message) => {
                toast.success(message);
                refetch();
              }}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
