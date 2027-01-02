"use client";

import { useState } from "react";
import TimeAgo from "@/components/admin/TimeAgo";
import ConfirmDialog from "@/components/dashboard/ConfirmDialog";
import FormField from "@/components/FormField";
import ErrorSummary from "@/components/ErrorSummary";
import { lookText, lookTitle } from "@/components/admin/look/styles";
import { linkClass, primaryButton, secondaryButton } from "@/components/team/social/shared";
import Words from "@/components/team/Words";
import { useAuth } from "@/lib/auth";
import {
  addReply,
  editMessage,
  postMessage,
  removeMessage,
  removeReply,
  setStarted,
  shareDraft,
  skipDraft,
  tickMessage,
  untickMessage,
  type BoardDraft,
  type BoardPerson,
  type BoardUpdate,
  type MessageBoard,
} from "@/lib/team/messageBoard";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { usePress, type Act } from "./act";
import MessageForm, { PrivateWarning } from "./MessageForm";

const smallLink = `${linkClass} cursor-pointer font-body text-[13px] disabled:opacity-60`;
const names = new Intl.ListFormat("en");

/** Messages to read and tick, oldest first. Ones read by everyone drop off, into a closed list at the bottom. */
export default function MessageBoardView({ board, act }: { board: MessageBoard; act: Act }) {
  const [writing, setWriting] = useState(false);
  const isAdmin = useAuth().user?.accountType === "admin";
  const { to_read: toRead, earlier, finished, drafts, people } = board;

  return (
    <section aria-labelledby="board-title" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-[280px] flex-col gap-1">
          <h3 id="board-title" className={lookTitle}>
            From the Team
          </h3>
          <p className={lookText}>
            {isAdmin ? "Read these first. The team's to-do lists won't show up until they've read theirs." : "Read these first. Your to-do list won't show up until you do."}
          </p>
        </div>
        {!writing && (
          <button type="button" onClick={() => setWriting(true)} className={secondaryButton}>
            Write a message
          </button>
        )}
      </div>

      {writing && (
        <MessageForm id="new" label="Write a message" submitLabel="Post to the team" onSubmit={(message) => act((t) => postMessage(t, message), "Posted to the team.")} onCancel={() => setWriting(false)} />
      )}

      {drafts.length > 0 && (
        <div className="flex flex-col gap-3 rounded-[22px] bg-[#e3ecdc] p-5">
          <h4 className="font-display font-bold text-[16px] text-[#423926]">Waiting for your OK ({drafts.length})</h4>
          <p className="font-body text-[14px] text-[#596155]">Claude wrote these. The team can&apos;t see them until you share them.</p>
          <ul className="flex flex-col gap-3">
            {drafts.map((draft) => (
              <li key={draft.id}>
                <Draft draft={draft} act={act} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <p role="status" className="font-body text-[15px] text-[#423926]">
        {toRead.length === 0 ? "You're all caught up." : `You have ${toRead.length} ${toRead.length === 1 ? "thing" : "things"} to read. Tick each one when you've read it.`}
        {board.last_checked_in && (
          <span className="text-[#596155]">
            {" "}
            You last ticked something <TimeAgo iso={board.last_checked_in} />.
          </span>
        )}
      </p>
      {toRead.length > 0 && (
        <ul className="flex flex-col gap-3">
          {toRead.map((update) => (
            <li key={update.id}>
              <Update update={update} unread act={act} />
            </li>
          ))}
        </ul>
      )}

      {people.length > 0 && (
        <div className="rounded-[16px] border border-[#dbe0d9] bg-white p-4">
          <h4 className="pb-2 font-display font-bold text-[16px] text-[#423926]">Who&apos;s caught up</h4>
          <ul className="flex flex-col gap-1 font-body text-[14px] text-[#423926]">
            {people.map((person) => (
              <Person key={person.user_id} person={person} act={act} />
            ))}
          </ul>
        </div>
      )}

      <ReadMessages label="Waiting for others to read" updates={earlier} act={act} />
      <ReadMessages label="Old messages everyone has read" updates={finished} act={act} />
    </section>
  );
}

function Person({ person, act }: { person: BoardPerson; act: Act }) {
  const { busy, press } = usePress(act);
  const { user_id: id, name, started } = person;
  const mark = (value: boolean, done: string) => press((t) => setStarted(t, id, value), done);
  return (
    <li className="flex flex-wrap items-baseline gap-x-2">
      <span className="font-semibold">{name}</span>
      {started === false ? (
        <>
          <span>Hasn&apos;t started yet, so messages don&apos;t wait for them</span>
          <button type="button" disabled={busy} aria-label={`${name} has started`} onClick={() => mark(true, `New messages will wait for ${name} from now on.`)} className={smallLink}>
            They&apos;ve started
          </button>
        </>
      ) : (
        <>
          <span>{person.to_read === 0 ? "All caught up" : `${person.to_read} left to read`}</span>
          <span className="text-[#596155]">
            Last ticked something: <TimeAgo iso={person.last_checked_in} fallback="never" />
          </span>
          {started && person.last_checked_in === null && (
            <button type="button" disabled={busy} aria-label={`${name} hasn't started yet`} onClick={() => mark(false, `Messages won't wait for ${name} until they start.`)} className={smallLink}>
              Hasn&apos;t started yet?
            </button>
          )}
        </>
      )}
    </li>
  );
}

function ReadMessages({ label, updates, act }: { label: string; updates: BoardUpdate[]; act: Act }) {
  if (updates.length === 0) return null;
  return (
    <details>
      <summary className="w-fit cursor-pointer font-body text-[14px] text-[#2c4a34] underline">
        {label} ({updates.length})
      </summary>
      <ul className="flex flex-col gap-3 pt-3">
        {updates.map((update) => (
          <li key={update.id}>
            <Update update={update} act={act} />
          </li>
        ))}
      </ul>
    </details>
  );
}

/** A write-up Claude drafted, for an admin to share, reword or leave out. */
function Draft({ draft, act }: { draft: BoardDraft; act: Act }) {
  const [editing, setEditing] = useState(false);
  const { busy, press } = usePress(act);
  if (editing) {
    return (
      <MessageForm id={`draft-${draft.id}`} label={`Change: ${draft.title}`} start={draft} submitLabel="Share with the team" onSubmit={(message) => act((t) => shareDraft(t, draft.id, message), "Shared with the team.")} onCancel={() => setEditing(false)} />
    );
  }
  return (
    <article aria-label={draft.title} className="flex flex-col gap-3 rounded-[12px] border border-[#dbe0d9] bg-white p-4">
      <h5 className="font-display font-bold text-[16px] text-[#423926]">{draft.title}</h5>
      <Words text={draft.body} />
      <PrivateWarning message={draft} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <button type="button" disabled={busy} onClick={() => press((t) => shareDraft(t, draft.id, draft), "Shared with the team.")} className={primaryButton}>
          Share with the team
        </button>
        <button type="button" disabled={busy} onClick={() => setEditing(true)} className={smallLink}>
          Change the words
        </button>
        <button type="button" disabled={busy} onClick={() => press((t) => skipDraft(t, draft.id), "Left out. The team won't see it.")} className={smallLink}>
          Don&apos;t share
        </button>
      </div>
    </article>
  );
}

function Update({ update, unread = false, act }: { update: BoardUpdate; unread?: boolean; act: Act }) {
  const [open, setOpen] = useState<"edit" | "reply" | "remove" | null>(null);
  const { busy, press } = usePress(act);
  const { id, title, readers, replies } = update;
  const close = () => setOpen(null);

  if (open === "edit") {
    return <MessageForm id={String(id)} label={`Change: ${title}`} start={update} submitLabel="Save" offerReadAgain onSubmit={(message, again) => act((t) => editMessage(t, id, message, again), "Saved.")} onCancel={close} />;
  }
  return (
    <article aria-label={title} className={`flex flex-col gap-3 rounded-[18px] border p-5 ${unread ? "border-[#f3d9a4] bg-[#fdf3da]" : "border-[#ebe4d0] bg-white"}`}>
      <div className="flex flex-col gap-1">
        <h4 className="font-display font-bold text-[16px] text-[#423926]">{title}</h4>
        <p className="font-body text-[13px] text-[#596155]">
          {update.source === "claude" ? `Written by Claude, shared by ${update.by}` : update.by}, <TimeAgo iso={update.posted_at} />
          {update.edited_at && " (changed since)"}
        </p>
      </div>
      <Words text={update.body} />

      {replies.length > 0 && (
        <ul aria-label="Replies" className="flex flex-col gap-3 border-l-2 border-[#dbe0d9] pl-4">
          {replies.map((reply) => (
            <li key={reply.id} className="flex flex-col gap-1">
              <p className="font-body text-[13px] text-[#596155]">
                <span className="font-semibold text-[#423926]">{reply.by}</span>, <TimeAgo iso={reply.at} />
                {reply.can_remove && (
                  <button type="button" disabled={busy} aria-label={`Remove ${reply.by}'s reply`} onClick={() => press((t) => removeReply(t, id, reply.id), "Reply removed.")} className={`${smallLink} ml-2`}>
                    Remove
                  </button>
                )}
              </p>
              <Words text={reply.body} />
            </li>
          ))}
        </ul>
      )}

      {readers && (
        <p className="font-body text-[13px] text-[#596155]">
          {readers.read.length > 0 ? `Read by ${names.format(readers.read)}.` : "Nobody has read it yet."}
          {readers.waiting.length > 0 && ` Still to read it: ${names.format(readers.waiting)}.`}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {unread ? (
          <label className="flex cursor-pointer items-center gap-3 rounded-full bg-white px-4 py-2 font-body font-semibold text-[14px] text-[#253022] has-disabled:opacity-60">
            <input type="checkbox" checked={busy} disabled={busy} onChange={() => press((t) => tickMessage(t, update))} aria-label={`I've read this: ${title}`} className="size-5 accent-[#2c4a34]" />
            I&apos;ve read this
          </label>
        ) : (
          update.ticked && (
            <button type="button" disabled={busy} onClick={() => press((t) => untickMessage(t, id))} className={smallLink}>
              Mark as not read
            </button>
          )
        )}
        {open !== "reply" && (
          <button type="button" onClick={() => setOpen("reply")} className={smallLink}>
            Reply
          </button>
        )}
        {update.can_edit && (
          <>
            <button type="button" onClick={() => setOpen("edit")} className={smallLink}>
              Change
            </button>
            <button type="button" onClick={() => setOpen("remove")} className={smallLink}>
              Remove
            </button>
          </>
        )}
      </div>
      {open === "reply" && <ReplyForm id={id} title={title} act={act} onClose={close} />}
      <ConfirmDialog
        open={open === "remove"}
        title="Remove this message?"
        body={`"${title}" and its replies will be gone for everyone.`}
        confirmLabel="Remove"
        danger
        loading={busy}
        onConfirm={() => press((t) => removeMessage(t, id), "Message removed.").then(close)}
        onCancel={close}
      />
    </article>
  );
}

function ReplyForm({ id, title, act, onClose }: { id: number; title: string; act: Act; onClose: () => void }) {
  const form = useFormSubmit({ idPrefix: `reply-${id}-`, fields: { body: "Your reply" } });
  const [body, setBody] = useState("");
  return (
    <form
      aria-label={`Reply to ${title}`}
      onSubmit={form.handleSubmit(async () => {
        await act((t) => addReply(t, id, body), "Reply posted.");
        onClose();
      })}
      className="flex flex-col gap-3"
    >
      <ErrorSummary {...form.summary} />
      <FormField as="textarea" label="Your reply" {...form.field("body")} value={body} maxLength={2000} rows={3} onChange={(e) => setBody(e.target.value)} hint="Everyone on the team can see replies." />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={form.submitting} className={primaryButton}>
          {form.submitting ? "Posting…" : "Post reply"}
        </button>
        <button type="button" onClick={onClose} disabled={form.submitting} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}
