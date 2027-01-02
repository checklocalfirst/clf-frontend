"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import { ApiError } from "@/lib/api";
import { useAuth, useToken } from "@/lib/auth";
import { skipsImageOptimiser } from "@/lib/photos/storageUrls";
import type { Campaign } from "@/lib/team/campaigns";
import type { ReelVideo } from "@/lib/team/socialVideo";
import { useFormSubmit } from "@/lib/useFormSubmit";
import {
  BUSINESS_KINDS,
  canAutoPost,
  CAPTION_MAX,
  captionStarter,
  captionTips,
  createPost,
  defaultTitle,
  HASHTAG_GROUPS,
  HASHTAGS_MAX,
  hasHashtag,
  hashtagsIn,
  instagramHandle,
  photoStarter,
  toggleHashtag,
  deletePost,
  FORMAT_LABELS,
  FORMATS_TO_PLAN,
  KIND_LABELS,
  PLATFORM_LABELS,
  setPostStatus,
  updatePost,
  type PostFormat,
  type PostingMode,
  type PostInput,
  type PostKind,
  type PostPhoto,
  type PostPlatform,
  type PostStatus,
  type SocialBusiness,
  type SocialPost,
  type StepExtra,
} from "@/lib/team/socialPlanner";
import AutoPosting from "./AutoPosting";
import PostPreview from "./PostPreview";
import ReelVideoPicker from "./ReelVideoPicker";
import { CAMPAIGNS, linkClass, PLANNER_PATH, primaryButton, secondaryButton, StatusPill, turnsSoFar, type OpenedFrom } from "./shared";

type PickablePhoto = PostPhoto & { thumb: string };

export type NewPost = Pick<PostInput, "post_date" | "post_time" | "kind" | "format" | "business_id"> & Partial<Pick<PostInput, "campaign_id" | "evergreen">>;

const FIELDS = {
  kind: "What it's about",
  business_id: "Business",
  format: "Format",
  platforms: "Where it goes",
  post_date: "Day",
  post_time: "Time",
  photo_ids: "Photos",
  video_path: "Video",
  media_link: "Link to other photos or the video",
  caption: "Caption",
  title: "Name on the calendar",
  campaign_id: "Campaign",
  evergreen: "Evergreen",
  posted_url: "Link to the post",
  note: "What should change?",
};

interface Values {
  kind: PostKind;
  business_id: number | null;
  format: PostFormat;
  platforms: PostPlatform[];
  post_date: string;
  post_time: string;
  photo_ids: number[];
  media_link: string;
  video: ReelVideo | null;
  trial_reel: boolean;
  campaign_id: number | null;
  evergreen: boolean;
  caption: string;
  title: string;
}

/** What a new post about `business` starts with: words and photos from its listing. */
const startFrom = (business: SocialBusiness | undefined, kind: PostKind, format: PostFormat) => ({
  caption: business ? captionStarter(business, kind) : "",
  photo_ids: business ? photoStarter(business, kind, format) : [],
});

function initialValues(post: SocialPost | null, start: NewPost | undefined, businesses: SocialBusiness[]): Values {
  // A link can name a business that has moved to Basic since. Posts are for Premium members only.
  const asked = businesses.find(({ id, premium }) => premium && id === start?.business_id);
  const fresh = startFrom(
    asked,
    start?.kind ?? "spotlight",
    start?.format ?? "undecided"
  );
  return {
    kind: post?.kind ?? start?.kind ?? "spotlight",
    business_id: post ? (post.business?.id ?? null) : (asked?.id ?? null),
    format: post?.format ?? start?.format ?? "undecided",
    platforms: post?.platforms ?? ["instagram", "facebook"],
    post_date: post?.post_date ?? start?.post_date ?? "",
    post_time: post?.post_time ?? start?.post_time ?? "",
    photo_ids: post?.photos.map(({ id }) => id) ?? fresh.photo_ids,
    media_link: post?.media_link ?? "",
    video: post?.video ?? null,
    // Starting a reel ticks this, unless a business would lose its place as collaborator.
    trial_reel: post?.trial_reel ?? (start?.format === "reel" && !asked),
    campaign_id: post ? post.campaign_id : (start?.campaign_id ?? null),
    evergreen: post?.evergreen ?? start?.evergreen ?? false,
    caption: post ? (post.caption ?? "") : fresh.caption,
    title: post?.title ?? "",
  };
}

/**
 * Write one post and move it along: draft, ready for Tessa, approved, scheduled, posted.
 * Every step saves first, so what Tessa reads and approves is what's on the screen.
 */
export default function PostEditor({
  post,
  start,
  businesses,
  generalPhotos = [],
  posting = "off",
  month,
  from = CAMPAIGNS,
  campaigns = [],
  onSaved,
}: {
  post: SocialPost | null;
  start?: NewPost;
  businesses: SocialBusiness[];
  /** Our Reno and general photos, for a post that isn't about one business. */
  generalPhotos?: PickablePhoto[];
  posting?: PostingMode;
  /** The month and view it was opened from, to go back to. */
  month: string;
  from?: OpenedFrom;
  campaigns?: readonly Pick<Campaign, "id" | "name">[];
  onSaved?: (post: SocialPost) => void;
}) {
  const { user } = useAuth();
  const isAdmin = user?.accountType === "admin";
  const backHref = `${PLANNER_PATH}?${from.query}month=${month}`;
  const token = useToken();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const form = useFormSubmit({ idPrefix: "post-", fields: FIELDS });
  const [initial] = useState(() => initialValues(post, start, businesses));
  const [values, setValues] = useState(initial);
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState("");
  const [postedUrl, setPostedUrl] = useState("");
  const set = (changes: Partial<Values>) => setValues((v) => ({ ...v, ...changes }));
  // What the planner filled in by itself, which it may swap again. A person's own words and photos stay.
  const [filled, setFilled] = useState({ caption: initial.caption, photo_ids: initial.photo_ids });

  const status: PostStatus = post?.status ?? "draft";
  const locked = status === "posted" || !!post?.publishing;
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  const business = businesses.find(({ id }) => id === values.business_id) ?? null;
  const onBasic = business !== null && !business.premium;
  const photos: PickablePhoto[] = business?.photos ?? generalPhotos;
  const photoById = new Map(photos.map((photo) => [photo.id, photo]));
  const chosen = values.photo_ids.flatMap((id) => photoById.get(id) ?? post?.photos.find((photo) => photo.id === id) ?? []);
  const tips = locked ? [] : captionTips(values.caption, values, business);
  const reel = values.format === "reel";
  const trial = reel && values.trial_reel && values.platforms.includes("instagram");
  const collaborate = !!business && values.format !== "story" && !trial && values.platforms.includes("instagram");
  const handle = business && instagramHandle(business.instagram_url);
  const collaborator = handle ? `@${handle}` : "the business";
  const undecided = values.format === "undecided";
  const idea = !values.post_date;
  const autoTitle = defaultTitle(values.kind, business?.name ?? null);

  // Closing the tab or reloading with unsaved words asks first.
  useEffect(() => {
    if (!dirty && !uploading) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, uploading]);

  function save(signedIn: string): Promise<SocialPost> {
    const { video, ...rest } = values;
    const input: PostInput = {
      ...rest,
      video_path: reel ? (video?.path ?? null) : null,
      video_seconds: reel ? (video?.seconds ?? null) : null,
      title: values.title.trim() || autoTitle,
      post_date: values.post_date || null,
      // An idea has no day yet, so it has no time either.
      post_time: (values.post_date && values.post_time) || null,
      trial_reel: trial,
      media_link: values.media_link.trim() || null,
      caption: values.caption.trim() || null,
    };
    return post ? updatePost(signedIn, post.id, post.version, input) : createPost(signedIn, input);
  }

  /** Shows the newest saved post: in place, or at its own address when it was just created. */
  function show(saved: SocialPost) {
    if (onSaved) onSaved(saved);
    else router.replace(`${PLANNER_PATH}?post=${saved.id}&${from.query}month=${(saved.post_date ?? month).slice(0, 7)}`);
  }

  function run(step: PostStatus | null, message: string, extra: StepExtra = {}) {
    void form.run(async () => {
      if (!token) return;
      let saved = !post || dirty ? await save(token) : post;
      if (step && (saved.status !== step || extra.auto)) {
        try {
          // Tessa's one tap for both: approve it, then let it go up by itself.
          if (extra.auto && isAdmin && (saved.status === "draft" || saved.status === "ready")) {
            saved = await setPostStatus(token, saved.id, { status: "approved", version: saved.version });
          }
          saved = await setPostStatus(token, saved.id, { status: step, version: saved.version, ...extra });
        } catch (err) {
          // The words were saved even though the step wasn't taken. A new post moves to its own
          // address, so trying again can't save a second copy.
          if (saved === post) throw err;
          const missing = err instanceof ApiError ? Object.values(err.fields) : [];
          const reason = missing.length > 0 ? missing.join(" ") : err instanceof Error ? err.message : "";
          toast.error(`Your words are saved, but the next step didn't go through. ${reason}`);
          show(saved);
          return;
        }
      }
      toast.success(message);
      show(saved);
    });
  }

  function togglePhoto(id: number) {
    set({ photo_ids: values.photo_ids.includes(id) ? values.photo_ids.filter((other) => other !== id) : [...values.photo_ids, id] });
  }

  /** Changes who or what the post is about. A new post then starts from that business's listing. */
  function choose(changes: Partial<Pick<Values, "kind" | "business_id" | "format">>) {
    const next = { ...values, ...changes };
    const switched = next.business_id !== values.business_id;
    if (switched) next.photo_ids = [];
    if (switched || (next.format === "reel" && !reel)) next.trial_reel = next.format === "reel" && !next.business_id;
    if (!post) {
      const fresh = startFrom(businesses.find(({ id }) => id === next.business_id), next.kind, next.format);
      if (!values.caption.trim() || values.caption === filled.caption) next.caption = fresh.caption;
      if (switched || values.photo_ids.join() === filled.photo_ids.join()) next.photo_ids = fresh.photo_ids;
      setFilled(fresh);
    }
    setValues(next);
  }

  function startCaption() {
    if (!business) return;
    const write = () => set({ caption: captionStarter(business, values.kind) });
    if (!values.caption.trim()) write();
    else confirm.ask({ title: "Replace this caption?", body: "What you've written will be swapped for a new start from their listing.", confirmLabel: "Replace it", onConfirm: write });
  }

  function remove() {
    if (!post) return;
    confirm.ask({
      title: "Delete this post?",
      body: "It comes off the calendar for everyone. Anything already on Instagram or Facebook stays there.",
      confirmLabel: "Delete",
      onConfirm: async () => {
        if (!token) return;
        await deletePost(token, post.id);
        toast.success("Post deleted.");
        router.replace(backHref);
      },
    });
  }

  async function copyCaption() {
    try {
      await navigator.clipboard.writeText(values.caption.trim());
      toast.success("Caption copied.");
    } catch {
      toast.error("Your browser didn't allow copying. Select the caption and copy it by hand.");
    }
  }

  const button = { type: "button" as const, disabled: form.submitting || uploading };

  const automatic = !!post && posting !== "off" && canAutoPost(post);
  const byHand = (
    <>
      <ol className="flex flex-col gap-3 font-body text-[14px] text-[#423926] list-decimal pl-5">
        <li>
          <button type="button" onClick={copyCaption} className={`${linkClass} cursor-pointer`}>
            Copy the caption
          </button>
        </li>
        {chosen.length > 0 && (
          <li>
            Open each photo and save it:{" "}
            {chosen.map((photo, i) => (
              <a key={photo.id} href={photo.url} target="_blank" rel="noopener noreferrer" className={`${linkClass} mr-2`}>
                Photo {i + 1}
              </a>
            ))}
          </li>
        )}
        {post?.video && (
          <li>
            <a href={post.video.url} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Open the video
            </a>{" "}
            and save it.
          </li>
        )}
        {post?.media_link && (
          <li>
            <a href={post.media_link} target="_blank" rel="noopener noreferrer" className={linkClass}>
              Open the other photos or video
            </a>
          </li>
        )}
        <li>Post it, or schedule it, on {values.platforms.map((platform) => PLATFORM_LABELS[platform]).join(" and ")}. {business ? `Tag ${collaborator} and add the location.` : "Add the location."}</li>
        {collaborate && (
          <li>
            <span className="font-semibold">Add {collaborator} as a collaborator.</span> Before you share it on Instagram, tap Tag people, then Invite
            collaborators. A tag alone doesn&apos;t put the post on their page.
          </li>
        )}
        {trial && <li>Turn on Trial before you share it on Instagram. Later, if it does well, open it there and share it with everyone.</li>}
        <li>Come back and mark it here.</li>
      </ol>
      <div className="flex flex-wrap items-end gap-3 border-t border-[#dbe0d9] pt-4">
        <FormField
          label={`${FIELDS.posted_url} (optional)`}
          type="url"
          {...form.field("posted_url")}
          value={postedUrl}
          placeholder="https://www.instagram.com/p/…"
          onChange={(e) => setPostedUrl(e.target.value)}
          className="w-full sm:w-[320px]"
        />
        <button {...button} onClick={() => run("posted", "Marked as posted.", { posted_url: postedUrl.trim() || undefined })} className={primaryButton}>
          Mark as posted
        </button>
        <button
          {...button}
          onClick={() => (status === "approved" ? run("scheduled", "Marked as scheduled.") : run("approved", "Back to approved."))}
          className={secondaryButton}
        >
          {status === "approved" ? "Mark as scheduled" : "Not scheduled after all"}
        </button>
      </div>
    </>
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="font-display font-bold text-[24px] text-[#253022]">{post ? post.title : "Plan a Post"}</h2>
        {post && <StatusPill status={status} />}
      </div>

      {post?.review_note && (
        <div className="rounded-[12px] bg-[#f9dca4] p-4 font-body text-[14px] text-[#423926]">
          <p className="font-semibold">Tessa asked for a change:</p>
          <p className="whitespace-pre-wrap">{post.review_note}</p>
        </div>
      )}
      {post?.business && !post.business.live && (
        <p className="rounded-[12px] bg-[#f9dca4] p-4 font-body text-[14px] text-[#423926]">
          {post.business.name} isn&apos;t live on the website right now. Check with Tessa before posting about them.
        </p>
      )}

      {onBasic && !locked && (
        <p className="rounded-[12px] bg-[#f9dca4] p-4 font-body text-[14px] text-[#423926]">
          {business.name} is on Basic now, and posts are for Premium members only. Choose a Premium member, or delete this post.
        </p>
      )}

      <ErrorSummary {...form.summary} />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-8 items-start">
        <fieldset disabled={locked || form.submitting} className="flex flex-col gap-5 min-w-0">
          <legend className="sr-only">The post</legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField as="select" label={FIELDS.kind} {...form.field("kind")} value={values.kind} onChange={(e) => choose({ kind: e.target.value as PostKind })}>
              {(Object.keys(KIND_LABELS) as PostKind[]).map((kind) => (
                <option key={kind} value={kind}>
                  {KIND_LABELS[kind]}
                </option>
              ))}
            </FormField>
            <FormField
              as="select"
              label={BUSINESS_KINDS.has(values.kind) ? FIELDS.business_id : "Business (if it features one)"}
              {...form.field("business_id")}
              value={values.business_id ?? ""}
              onChange={(e) => choose({ business_id: e.target.value ? Number(e.target.value) : null })}
              hint={business ? turnsSoFar(business) : undefined}
            >
              <option value="">{BUSINESS_KINDS.has(values.kind) ? "Choose a business" : "None"}</option>
              {post?.business && !businesses.some(({ id }) => id === post.business?.id) && <option value={post.business.id}>{post.business.name} (not live)</option>}
              {onBasic && <option value={business.id}>{business.name} (on Basic)</option>}
              {businesses
                .filter(({ premium }) => premium)
                .sort((a, b) => a.name.localeCompare(b.name))
                .map(({ id, name }) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
            </FormField>
            <FormField as="select" label={FIELDS.format} {...form.field("format")} value={values.format} onChange={(e) => choose({ format: e.target.value as PostFormat })} hint={undecided ? "Whoever makes it picks. Choose one before it goes to Tessa." : undefined}>
              {(initial.format === "photo" ? [...FORMATS_TO_PLAN, "photo" as const] : FORMATS_TO_PLAN).map((format) => (
                <option key={format} value={format}>
                  {FORMAT_LABELS[format]}
                </option>
              ))}
            </FormField>
            <fieldset id="post-platforms" tabIndex={-1} className="flex flex-col gap-2">
              <legend className="font-body font-semibold text-[13px] text-[#423926] mb-2">{FIELDS.platforms}</legend>
              <div className="flex gap-5 h-[44px] items-center">
                {(Object.keys(PLATFORM_LABELS) as PostPlatform[]).map((platform) => (
                  <label key={platform} className="flex items-center gap-2 font-body text-[14px] text-[#423926]">
                    <input
                      type="checkbox"
                      checked={values.platforms.includes(platform)}
                      onChange={(e) => {
                        form.clearFieldError("platforms");
                        set({ platforms: e.target.checked ? [...values.platforms, platform] : values.platforms.filter((other) => other !== platform) });
                      }}
                      className="w-4 h-4 accent-[#2c4a34]"
                    />
                    {PLATFORM_LABELS[platform]}
                  </label>
                ))}
              </div>
              <FieldError message={form.errors.fields.platforms} />
            </fieldset>
            <FormField label={FIELDS.post_date} type="date" {...form.field("post_date")} value={values.post_date} onChange={(e) => set({ post_date: e.target.value })} hint={idea ? (values.evergreen ? "No day, so it waits on the evergreen shelf." : "No day, so this is saved as an idea.") : undefined} />
            <FormField label={FIELDS.post_time} type="time" {...form.field("post_time")} value={values.post_time} onChange={(e) => set({ post_time: e.target.value })} hint={idea && values.post_time ? "Without a day, the time isn't saved." : "Reno time. Mornings around 9 and evenings around 6 do best."} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
            <FormField as="select" label={FIELDS.campaign_id} {...form.field("campaign_id")} value={values.campaign_id ?? ""} onChange={(e) => set({ campaign_id: e.target.value ? Number(e.target.value) : null })}>
              <option value="">None</option>
              {campaigns.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </FormField>
            <label className="flex items-start gap-2 sm:pt-7 font-body text-[14px] text-[#423926]">
              <input type="checkbox" checked={values.evergreen} onChange={(e) => set({ evergreen: e.target.checked })} className="mt-[3px] w-4 h-4 accent-[#2c4a34]" />
              <span>
                <span className="font-semibold">Evergreen</span>
                <span className="block text-[13px] text-[#596155]">Good any week of the year. Leave the day empty and it waits on the evergreen shelf.</span>
              </span>
            </label>
          </div>

          {!idea && !locked && (
            <button type="button" onClick={() => { form.clearFieldError("post_date"); set({ post_date: "", post_time: "" }); }} className={`${linkClass} -mt-2 self-start cursor-pointer font-body text-[14px]`}>
              No day yet? Keep it as an idea
            </button>
          )}

          {reel && values.platforms.includes("instagram") && (
            <label className="flex items-start gap-2 font-body text-[14px] text-[#423926]">
              <input type="checkbox" checked={values.trial_reel} onChange={(e) => set({ trial_reel: e.target.checked })} className="mt-[3px] w-4 h-4 accent-[#2c4a34]" />
              <span>
                <span className="font-semibold">Try it as a trial reel first</span>
                <span className="block text-[13px] text-[#596155]">
                  Only people who don&apos;t follow us see it, until it&apos;s shared with everyone.
                  {business && ` Instagram doesn't allow collaborators on a trial, so ${collaborator} can't be invited to this one.`}
                </span>
              </span>
            </label>
          )}

          {reel && !(locked && !values.video) && (
            <ReelVideoPicker
              video={values.video}
              error={form.errors.fields.video_path}
              onUploading={setUploading}
              onChange={(video) => {
                form.clearFieldError("video_path");
                set({ video });
              }}
            />
          )}

          <section id="post-photo_ids" tabIndex={-1} aria-label={reel ? "Cover photo" : "Photos"} className="flex flex-col gap-2">
            <h3 className="font-body font-semibold text-[13px] text-[#423926]">{reel ? "Cover photo (optional)" : FIELDS.photo_ids}</h3>
            {reel && <p className="font-body text-[13px] text-[#596155]">The first photo you tap is the reel&apos;s cover on Instagram. Without one, it shows the video&apos;s first moment.</p>}
            {!business && (
              <p className="font-body text-[13px] text-[#596155]">
                {photos.length > 0 ? "These are our Reno and general photos. Tap them in the order they should appear, or choose a business to use its photos." : "Choose a business to use its photos, or add Reno photos in the Photos tab."}
              </p>
            )}
            {business && photos.length === 0 && <p className="font-body text-[13px] text-[#596155]">We have no photos of them yet. Add some in the Photos tab.</p>}
            {photos.length > 0 && (
              <>
                {business && !reel && (
                  <p className="font-body text-[13px] text-[#596155]">
                    Tap photos in the order they should appear. Some listing photos came from the owner&apos;s own website, so
                    check they&apos;re happy for us to share them.
                  </p>
                )}
                <ul className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {photos.map((photo, i) => {
                    const place = values.photo_ids.indexOf(photo.id) + 1;
                    return (
                      <li key={photo.id}>
                        <button
                          type="button"
                          aria-pressed={place > 0}
                          aria-label={`Photo ${i + 1}${place ? `, number ${place} in the post` : ""}`}
                          onClick={() => {
                            form.clearFieldError("photo_ids");
                            togglePhoto(photo.id);
                          }}
                          className={`relative block w-full aspect-square rounded-[8px] overflow-hidden bg-[#d9d4cc] cursor-pointer ${place ? "ring-3 ring-[#2c4a34]" : "hover:opacity-80"}`}
                        >
                          <Image src={photo.thumb} alt="" fill sizes="110px" unoptimized={skipsImageOptimiser(photo.thumb)} className="object-cover" />
                          {place > 0 && (
                            <span className="absolute top-1 left-1 w-6 h-6 rounded-full bg-[#2c4a34] text-white font-body font-bold text-[12px] flex items-center justify-center">{place}</span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
            <FieldError message={form.errors.fields.photo_ids} />
          </section>

          <FormField
            label={FIELDS.media_link}
            type="url"
            {...form.field("media_link")}
            value={values.media_link}
            placeholder="https://"
            onChange={(e) => set({ media_link: e.target.value })}
            hint={reel ? "Optional. Only the video uploaded above can go up by itself." : "Optional. For anything that isn't in the Photos tab."}
          />

          <div className="flex flex-col gap-2">
            <FormField
              as="textarea"
              label={FIELDS.caption}
              {...form.field("caption")}
              rows={12}
              maxLength={CAPTION_MAX}
              value={values.caption}
              onChange={(e) => set({ caption: e.target.value })}
              hint={`${values.caption.length.toLocaleString("en-US")} of ${CAPTION_MAX.toLocaleString("en-US")} characters`}
            />
            {business && !locked && (
              <div className="flex flex-wrap items-center gap-3">
                <button {...button} onClick={startCaption} className={secondaryButton}>
                  Start from their listing
                </button>
                <span className="font-body text-[12px] text-[#596155]">Uses words already on their listing. Rewrite the opening so it sounds like us.</span>
              </div>
            )}
            {values.format !== "story" && !locked && <HashtagPicker caption={values.caption} onChange={(caption) => set({ caption })} />}
            {collaborate && !locked && (
              <p className="rounded-[10px] bg-[#dfe8d8] p-3 font-body text-[13px] text-[#253022]">
                {posting !== "off" && handle && canAutoPost(values) ? (
                  <>
                    <span className="font-semibold">Tag {collaborator} in the caption.</span> When the post goes up by itself, they&apos;re also invited as a
                    collaborator, so it shows on their page too once they accept.
                  </>
                ) : (
                  <>
                    <span className="font-semibold">Tag {collaborator} and add them as a collaborator.</span> They&apos;re two different things: a tag only
                    links to their page. A collaborator&apos;s page shows the post too, once they accept.
                  </>
                )}
              </p>
            )}
            {tips.length > 0 && (
              <div className="rounded-[10px] bg-[#faf6e9] border border-[#dbe0d9] p-3 font-body text-[13px] text-[#423926]">
                <p className="font-semibold">Before it goes up</p>
                <ul className="list-disc pl-5">
                  {tips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <FormField
            label={FIELDS.title}
            {...form.field("title")}
            value={values.title}
            maxLength={120}
            placeholder={autoTitle}
            onChange={(e) => set({ title: e.target.value })}
            hint="Only the team sees this. Leave it empty and we'll name it for you."
          />
        </fieldset>

        <PostPreview caption={values.caption} photos={post?.cover_url ? [{ id: 0, url: post.cover_url }] : reel ? chosen.slice(0, 1) : chosen}
          video={reel ? values.video?.url : undefined} format={values.format} place={business?.city?.trim() || "Reno, Nevada"} />
      </div>

      <section aria-label="Next step" className="bg-white border border-[#dbe0d9] rounded-[16px] p-5 flex flex-col gap-4">
        {(status === "draft" || status === "ready") && (
          <>
            <div className="flex flex-wrap gap-3">
              {isAdmin && posting !== "off" && canAutoPost(values) && (!reel || values.video) && values.post_date && values.post_time && (
                <button {...button} onClick={() => run("scheduled", "Approved and scheduled.", { auto: "at_time" })} className={primaryButton}>
                  Approve and schedule
                </button>
              )}
              {isAdmin && !idea && !undecided && (
                <button {...button} onClick={() => run("approved", "Approved.")} className={posting === "off" ? primaryButton : secondaryButton}>
                  {dirty || !post ? "Save and approve" : "Approve"}
                </button>
              )}
              {!isAdmin && !idea && !undecided && status === "draft" && (
                <button {...button} onClick={() => run("ready", "Sent to Tessa.")} className={primaryButton}>
                  Send to Tessa
                </button>
              )}
              <button {...button} onClick={() => run(null, "Saved.")} disabled={button.disabled || (!!post && !dirty)} className={idea || undecided ? primaryButton : secondaryButton}>
                {status === "ready" ? "Save changes" : idea ? (values.evergreen ? "Save to the shelf" : "Save idea") : "Save draft"}
              </button>
            </div>
            {(idea || undecided) && (
              <p className="font-body text-[14px] text-[#596155]">
                {isAdmin ? "To approve it" : "To send it to Tessa"}, choose {[idea && "a day", undecided && "a reel or a carousel"].filter(Boolean).join(" and ")}.
              </p>
            )}
            {!isAdmin && status === "ready" && <p className="font-body text-[14px] text-[#596155]">Tessa has this one. You can still fix it until she approves it.</p>}
            {isAdmin && status === "ready" && (
              <div className="flex flex-col gap-3 border-t border-[#dbe0d9] pt-4">
                <FormField as="textarea" label={FIELDS.note} {...form.field("note")} rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
                <button {...button} disabled={form.submitting || !note.trim()} onClick={() => run("draft", "Sent back with your note.", { note: note.trim() })} className={`${secondaryButton} self-start`}>
                  Ask for changes
                </button>
              </div>
            )}
          </>
        )}

        {(status === "approved" || status === "scheduled") && (
          <>
            {dirty ? (
              <div className="flex flex-col gap-3">
                <p className="font-body text-[14px] text-[#596155]">
                  {idea || undecided ? "With no day or format, this goes back to being a draft." : isAdmin ? "Save your changes before posting." : "Tessa approved the earlier version, so a change needs her OK again."}
                </p>
                <button
                  {...button}
                  onClick={() => (isAdmin || idea || undecided ? run(null, "Saved.") : run("ready", "Sent to Tessa."))}
                  className={`${primaryButton} self-start`}
                >
                  {isAdmin || idea || undecided ? "Save changes" : "Save and send to Tessa"}
                </button>
              </div>
            ) : (
              <>
                {post && automatic && (
                  <AutoPosting post={post} posting={posting} collaborator={collaborate && handle ? `@${handle}` : null} disabled={button.disabled} onStep={run} />
                )}
                {post && posting !== "off" && !canAutoPost(post) && <p className="font-body text-[14px] text-[#596155]">Stories still go up by hand:</p>}
                {automatic ? (
                  !post?.publishing && (
                    <details>
                      <summary className="cursor-pointer font-body font-semibold text-[14px] text-[#2c4a34]">Post it by hand instead</summary>
                      <div className="flex flex-col gap-4 pt-4">{byHand}</div>
                    </details>
                  )
                ) : (
                  byHand
                )}
              </>
            )}
          </>
        )}

        {status === "posted" && (
          <div className="flex flex-wrap items-center gap-4">
            <p className="font-body text-[14px] text-[#423926]">{post?.publish_note?.startsWith("This was practice") ? "Practice post done." : "This one is up."}</p>
            {post?.publish_note && <p className="w-full rounded-[10px] bg-[#f9dca4] p-3 font-body text-[14px] text-[#423926]">{post.publish_note}</p>}
            {post?.posted_url && (
              <a href={post.posted_url} target="_blank" rel="noopener noreferrer" className={`${linkClass} font-body text-[14px]`}>
                See the post
              </a>
            )}
            {post?.facebook_url && post.facebook_url !== post.posted_url && (
              <a href={post.facebook_url} target="_blank" rel="noopener noreferrer" className={`${linkClass} font-body text-[14px]`}>
                See it on Facebook
              </a>
            )}
            <button {...button} onClick={() => run("approved", "Back to approved.")} className={secondaryButton}>
              Not posted yet
            </button>
          </div>
        )}

        <div className="flex flex-wrap gap-5 font-body text-[13px]">
          <Link href={backHref} className={linkClass}>
            {dirty ? "Leave without saving" : `Back to ${from.name}`}
          </Link>
          {post && (isAdmin || status === "draft" || status === "ready") && (
            <button {...button} onClick={remove} className="text-red-700 underline cursor-pointer">
              Delete this post
            </button>
          )}
        </div>
      </section>
      {confirm.dialog}
    </div>
  );
}

function FieldError({ message }: { message: string | undefined }) {
  return message ? <p className="font-body text-[12px] text-red-600">{message}</p> : null;
}

/** The guide's hashtags to tap in and out of the caption, up to what Instagram allows. */
function HashtagPicker({ caption, onChange }: { caption: string; onChange: (caption: string) => void }) {
  const count = hashtagsIn(caption).length;
  return (
    <section aria-label="Hashtags" className="rounded-[10px] border border-[#dbe0d9] bg-white p-3 flex flex-col gap-2">
      <h3 className="font-body font-semibold text-[13px] text-[#423926]">
        Hashtags <span className="font-normal text-[#596155]">{count} used. Instagram allows {HASHTAGS_MAX}, so pick the best fit.</span>
      </h3>
      {HASHTAG_GROUPS.map(({ label, tags }) => (
        <div key={label} className="flex flex-col sm:flex-row gap-1 sm:gap-3">
          <span className="sm:w-[92px] flex-shrink-0 pt-1 font-body text-[12px] text-[#596155]">{label}</span>
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => {
              const used = hasHashtag(caption, tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={used}
                  disabled={!used && count >= HASHTAGS_MAX}
                  onClick={() => onChange(toggleHashtag(caption, tag))}
                  className={`rounded-full border px-3 py-1 font-body text-[12px] cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    used ? "border-[#2c4a34] bg-[#2c4a34] text-white" : "border-[#9ca889] text-[#2c4a34] hover:border-[#2c4a34]"
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
