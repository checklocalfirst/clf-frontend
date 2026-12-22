import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { formatLongDay, isGoingUp, PLATFORM_LABELS, renoClock, type PostingMode, type PostStatus, type SocialPost, type StepExtra } from "@/lib/team/socialPlanner";
import { formatTime12h } from "@/lib/hours";
import { primaryButton, secondaryButton } from "./shared";

/** An approved post's way out: schedule it, post it now, or see why it didn't go up and try again. */
export default function AutoPosting({
  post,
  posting,
  collaborator,
  disabled,
  onStep,
}: {
  post: SocialPost;
  posting: PostingMode;
  /** The Instagram name we invite, or null when there's nobody to invite. */
  collaborator: string | null;
  disabled: boolean;
  onStep: (step: PostStatus, message: string, extra?: StepExtra) => void;
}) {
  const confirm = useConfirm();
  const where = post.platforms.map((platform) => PLATFORM_LABELS[platform]).join(" and ");
  const when = post.post_date && post.post_time ? `${formatLongDay(post.post_date)} at ${formatTime12h(post.post_time)}` : null;
  const waiting = post.status === "scheduled" && post.auto_post && !post.publish_problem;
  const practice = posting === "practice";
  const button = { type: "button" as const, disabled };

  function postNow() {
    // Its reason says so when Meta went quiet partway, and a second try could then put it up twice.
    const maybeUp = post.publish_problem?.includes("It may be up");
    confirm.ask({
      title: practice ? "Practice posting this now?" : maybeUp ? `Did you check ${where}?` : `Post this to ${where} now?`,
      body: practice
        ? "Nothing really goes to Instagram or Facebook."
        : maybeUp
          ? "If the post is already up, trying again puts it up twice. If it is up, choose Post it by hand instead and mark it posted."
          : "Everyone who follows us can see it right away.",
      confirmLabel: maybeUp ? "It's not up, try again" : "Post it now",
      danger: !!maybeUp && !practice,
      onConfirm: () => onStep("scheduled", "It's on its way.", { auto: "now" }),
    });
  }

  if (isGoingUp(post, renoClock())) {
    return (
      <p role="status" className="rounded-[10px] bg-[#e4ecdf] p-3 font-body text-[14px] text-[#253022]">
        It&apos;s going up now. This can take a few minutes, and this page updates by itself.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {practice && (
        <p className="rounded-[10px] bg-[#f9dca4] p-3 font-body text-[14px] text-[#423926]">
          <span className="font-semibold">Practice mode.</span> You can try everything here, and nothing really goes to Instagram or Facebook.
        </p>
      )}
      {post.publish_problem && (
        <div role="alert" className="rounded-[10px] border border-red-300 bg-red-50 p-3 font-body text-[14px] text-[#423926]">
          <p className="font-semibold">This didn&apos;t go up.</p>
          <p>{post.publish_problem}</p>
        </div>
      )}
      <p className="font-body text-[14px] text-[#423926]">
        {waiting ? `It goes up by itself on ${where}, ${when}.` : when ? `Schedule it, and it goes up by itself on ${where}, ${when}.` : "Pick a day and time above to schedule it, or post it now."}
        {collaborator && post.platforms.includes("instagram") && ` ${collaborator} is invited as a collaborator. Instagram may not alert them, so message them to accept.`}
      </p>
      <div className="flex flex-wrap gap-3">
        {!waiting && !post.publish_problem && when && (
          <button {...button} onClick={() => onStep("scheduled", "Scheduled. It goes up by itself.", { auto: "at_time" })} className={primaryButton}>
            Schedule it
          </button>
        )}
        <button {...button} onClick={postNow} className={post.publish_problem ? primaryButton : secondaryButton}>
          {post.publish_problem ? "Try again now" : "Post it now"}
        </button>
        {(waiting || post.publish_problem) && (
          <button {...button} onClick={() => onStep("approved", "It won't go up by itself.")} className={secondaryButton}>
            Take it off the schedule
          </button>
        )}
      </div>
      {confirm.dialog}
    </div>
  );
}
