"use client";

import { useEffect, useState, type ChangeEvent } from "react";
import { useBusiness } from "@/components/dashboard/BusinessContext";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { ApiError } from "@/lib/api";
import { useToken } from "@/lib/auth";
import { ImageCheckError, PHOTO_ACCEPT, preparePhotoForUpload, type PreparedPhoto } from "@/lib/compressImage";
import { formatDate } from "@/lib/dates";
import { createPost, deleteMyPost, getMyPosts, MAX_CAPTION, type ManagedPost, type PostStatus } from "@/lib/feed/manage";
import { FEED_PATH } from "@/lib/feed/posts";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import PostThumb from "./PostThumb";

const COPY = {
  heading: "Local Feed",
  intro:
    "Share a photo and a few words with local shoppers, even the ones who aren't on Instagram. Everyone's posts show in the order they were posted.",
  notLive: "You can post here as soon as your listing is live.",
  photoHint: "Tall photos fit best. Wide ones are trimmed at the sides.",
  altHint: "Optional. A few words for people who can't see it, like \"A rack of vintage coats\".",
  review: "We take a quick look at each post before it shows.",
  sent: "Thanks! We'll take a quick look, then it goes on the Local Feed.",
  live: "Your post is on the Local Feed.",
  empty: "Nothing yet. Your posts will show here.",
};

const STATUS: Record<PostStatus, { label: string; className: string }> = {
  pending: { label: "Waiting for us to look", className: "bg-[#f3ecd9] text-[#423926]" },
  live: { label: "On the feed", className: "bg-[#2c4a34] text-white" },
  hidden: { label: "Not on the feed", className: "bg-[#e8ebe6] text-[#423926]" },
};

function OwnPostRow({ post, onDelete }: { post: ManagedPost; onDelete: () => void }) {
  const status = STATUS[post.status];
  return (
    <li className="flex gap-4 bg-white border border-[#dbe0d9] rounded-[12px] p-4">
      <PostThumb post={post} className="w-[84px] self-start" />
      <div className="min-w-0 flex-1 flex flex-col items-start gap-2">
        <p className={`font-body font-semibold text-[12px] rounded-full px-3 py-1 ${status.className}`}>{status.label}</p>
        <p className="font-body text-[14px] text-[#423926] whitespace-pre-line line-clamp-4 break-words max-w-full">{post.caption}</p>
        {post.status === "hidden" && post.review_note && (
          <p className="font-body text-[13px] text-[#423926] bg-[#faf6e9] rounded-[8px] px-3 py-2">A note from us: {post.review_note}</p>
        )}
        <div className="w-full flex items-center justify-between gap-3">
          <p className="font-body text-[12px] text-[#596155]">{formatDate(post.posted_at)}</p>
          <button
            type="button"
            onClick={onDelete}
            aria-label={`Delete the post "${(post.caption ?? "").slice(0, 40)}"`}
            className="font-display font-bold text-[12px] text-[#596155] uppercase py-1 hover:text-red-600 transition-colors cursor-pointer"
          >
            Delete
          </button>
        </div>
      </div>
    </li>
  );
}

function NewPostForm({ slug, onPosted }: { slug: string; onPosted: (post: ManagedPost) => void }) {
  const token = useToken();
  const [photo, setPhoto] = useState<PreparedPhoto | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  // A new key empties the file input after a post is sent.
  const [sent, setSent] = useState(0);
  const [preparing, setPreparing] = useState(false);
  const [caption, setCaption] = useState("");
  const [altText, setAltText] = useState("");
  const form = useFormSubmit({ fields: { photo: "Photo", caption: "Caption", alt_text: "What's in the photo" }, idPrefix: "post_" });
  const photoField = form.field("photo");

  useEffect(() => {
    if (!preview) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  async function choosePhoto(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    form.clearErrors();
    setPreparing(true);
    try {
      const prepared = await preparePhotoForUpload(file);
      setPhoto(prepared);
      setPreview(URL.createObjectURL(prepared.file));
    } catch (err) {
      input.value = ""; // so choosing the same file again still counts as a change
      setPhoto(null);
      setPreview(null);
      form.showError(err instanceof ImageCheckError ? ApiError.validation({ photo: err.message }) : err);
    } finally {
      setPreparing(false);
    }
  }

  const submit = form.handleSubmit(async () => {
    if (!token) return;
    const problems: Record<string, string> = {};
    if (!photo) problems.photo = "Choose a photo.";
    if (!caption.trim()) problems.caption = "Write a caption.";
    if (!photo || Object.keys(problems).length > 0) throw ApiError.validation(problems);
    const post = await createPost(token, slug, { photo: photo.file, details: photo.details, caption, altText });
    setPhoto(null);
    setPreview(null);
    setCaption("");
    setAltText("");
    setSent((n) => n + 1);
    onPosted(post);
  });

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5 bg-white border border-[#dbe0d9] rounded-[16px] p-5 md:p-6">
      <h3 className="font-display font-bold text-[18px] text-[#423926]">New post</h3>
      <ErrorSummary {...form.summary} />

      <div className="flex flex-col sm:flex-row gap-5">
        <div className="relative w-[160px] flex-shrink-0 aspect-[4/5] rounded-[12px] overflow-hidden bg-[#f4f3ee] border border-dashed border-[#9ca889] flex items-center justify-center">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file
            <img src={preview} alt="Your chosen photo, as it will be cropped" className="w-full h-full object-cover" />
          ) : (
            <span className="font-body text-[13px] text-[#596155] text-center px-4">{preparing ? "Getting your photo ready…" : "Your photo shows here"}</span>
          )}
        </div>
        <div className="flex flex-col gap-2 items-start">
          <label htmlFor={photoField.id} className="font-body font-semibold text-[13px] text-[#423926]">
            Photo
          </label>
          <input
            key={sent}
            id={photoField.id}
            type="file"
            accept={PHOTO_ACCEPT}
            disabled={preparing || form.submitting}
            onChange={choosePhoto}
            aria-invalid={photoField.error ? true : undefined}
            aria-describedby={`${photoField.id}-help`}
            className="w-full font-body text-[13px] text-[#596155] file:mr-3 file:rounded-[8px] file:border file:border-solid file:border-[#2c4a34] file:bg-white file:px-4 file:py-2 file:font-display file:font-bold file:text-[12px] file:uppercase file:text-[#2c4a34] file:cursor-pointer"
          />
          <p id={`${photoField.id}-help`} className={`font-body text-[12px] ${photoField.error ? "text-red-600" : "text-[#596155]"}`}>
            {photoField.error ?? photo?.warning ?? COPY.photoHint}
          </p>
        </div>
      </div>

      <FormField
        as="textarea"
        label="Caption"
        {...form.field("caption")}
        value={caption}
        maxLength={MAX_CAPTION}
        rows={5}
        placeholder="What's new?"
        onChange={(e) => setCaption(e.target.value)}
      />
      <FormField label="What's in the photo" {...form.field("alt_text")} hint={COPY.altHint} value={altText} maxLength={300} onChange={(e) => setAltText(e.target.value)} />

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={form.submitting || preparing}
          className="bg-[#2c4a34] rounded-[8px] px-6 py-3 font-display font-bold text-[13px] text-white uppercase hover:bg-[#253022] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {form.submitting ? "Sending..." : "Post it"}
        </button>
        <p className="font-body text-[13px] text-[#596155]">{COPY.review}</p>
      </div>
    </form>
  );
}

/** Owner dashboard: add a post to the Local Feed, and see what happened to earlier ones. */
export default function OwnerPosts() {
  const token = useToken();
  const { business } = useBusiness();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: posts, loading, error, refetch } = useApiResource((t) => getMyPosts(t, business.slug), [business.slug]);

  function handleDelete(post: ManagedPost) {
    confirm.ask({
      title: "Delete this post?",
      body: post.status === "live" ? "It comes off the Local Feed within a minute. This can't be undone." : "This can't be undone.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        if (!token) return;
        await deleteMyPost(token, business.slug, post.id);
        toast.success("Post deleted.");
        refetch();
      },
    });
  }

  return (
    <div className="flex flex-col gap-6 max-w-[680px]">
      <div className="flex flex-col gap-2">
        <h2 className="font-display font-bold text-[24px] text-[#423926]">{COPY.heading}</h2>
        <p className="font-body text-[14px] text-[#596155] leading-[1.6]">{COPY.intro}</p>
        <a href={FEED_PATH} target="_blank" rel="noopener" className="self-start font-display font-bold text-[13px] text-[#2c4a34] uppercase underline underline-offset-4 py-1">
          See the Local Feed
        </a>
      </div>

      {business.status === "approved" ? (
        <NewPostForm
          slug={business.slug}
          onPosted={(post) => {
            toast.success(post.status === "live" ? COPY.live : COPY.sent);
            refetch();
          }}
        />
      ) : (
        <p className="font-body text-[14px] text-[#423926] bg-[#faf6e9] border border-[#b7a78c] rounded-[12px] px-5 py-4">{COPY.notLive}</p>
      )}

      <section className="flex flex-col gap-3">
        <h3 className="font-display font-bold text-[18px] text-[#423926]">Your posts</h3>
        {loading && !posts && <p className="font-body text-[14px] text-[#596155]">Loading your posts…</p>}
        {error && <p role="alert" className="font-body text-[14px] text-red-600">{error}</p>}
        {posts?.length === 0 && <p className="font-body text-[14px] text-[#596155]">{COPY.empty}</p>}
        {posts && posts.length > 0 && (
          <ul className="flex flex-col gap-3">
            {posts.map((post) => (
              <OwnPostRow key={post.id} post={post} onDelete={() => handleDelete(post)} />
            ))}
          </ul>
        )}
      </section>

      {confirm.dialog}
    </div>
  );
}
