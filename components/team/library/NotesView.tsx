"use client";

import { useEffect, useState } from "react";
import TimeAgo from "@/components/admin/TimeAgo";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { pillCream } from "@/components/admin/look/styles";
import { LoadError, primaryButton, secondaryButton } from "@/components/team/social/shared";
import Words from "@/components/team/Words";
import { useToken } from "@/lib/auth";
import { addNote, changeNote, deleteNote, hasWords, listNotes, type NoteWords, type TeamNote } from "@/lib/team/library";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { FilterBar, PageTitle, smallLink, VisibilityField, WhoSees, type Shown } from "./shared";

/** Typed pages: meeting notes, ideas, how something is done. */
export default function NotesView() {
  const token = useToken();
  const { data, error, refetch } = useApiResource(listNotes);
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState<Shown>("all");
  const [writing, setWriting] = useState(false);

  const notes = data?.notes.filter((note) => (shown === "all" || note.visibility === shown) && hasWords(`${note.title} ${note.body}`, typed.trim())) ?? [];
  return (
    <div className="flex flex-col gap-6">
      <PageTitle
        title="Notes"
        script="Write it down before it gets away."
        photo="/membership/flowers-shopkeeper.jpg"
        action={
          data &&
          !writing && (
            <button type="button" onClick={() => setWriting(true)} className={pillCream}>
              Write a note
            </button>
          )
        }
      >
        Meeting notes, ideas and anything else worth writing down.
      </PageTitle>
      {error && <LoadError message={error} retry={refetch} />}
      {!data && !error && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {data && (
        <>
          {writing && (
            <NoteForm
              id="new"
              label="Write a note"
              start={{ title: "", body: "", visibility: data.can_keep_private ? "private" : "team" }}
              canKeepPrivate={data.can_keep_private}
              save={async (note) => {
                if (token) await addNote(token, note);
              }}
              onClose={(saved) => {
                setWriting(false);
                if (saved) refetch();
              }}
            />
          )}
          {data.notes.length > 0 && <FilterBar what="notes" typed={typed} onType={setTyped} shown={shown} onShow={setShown} canKeepPrivate={data.can_keep_private} />}
          {notes.length === 0 ? (
            <p role="status" className="font-body text-[15px] text-[#596155]">
              {data.notes.length === 0 ? "No notes yet." : "No notes match. Try fewer words."}
            </p>
          ) : (
            <ul aria-label="Notes" className="flex flex-col gap-3">
              {notes.map((note) => (
                <li key={note.id}>
                  <Note note={note} canKeepPrivate={data.can_keep_private} onChanged={refetch} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

/** Closed to its title until it's opened, so a long list stays easy to look through. */
function Note({ note, canKeepPrivate, onChanged }: { note: TeamNote; canKeepPrivate: boolean; onChanged: () => void }) {
  const token = useToken();
  const toast = useToast();
  const confirm = useConfirm();
  const [open, setOpen] = useState(false);
  // The version being changed. Kept, so a reload behind the form can't slip a newer one in.
  const [changing, setChanging] = useState<TeamNote | null>(null);
  const bodyId = `note-${note.id}-words`;

  if (changing) {
    return (
      <NoteForm
        id={String(note.id)}
        label={`Change ${changing.title}`}
        start={changing}
        canKeepPrivate={canKeepPrivate}
        save={async (words) => {
          if (token) await changeNote(token, note.id, words, changing.version);
        }}
        onClose={(saved) => {
          setChanging(null);
          if (saved) onChanged();
        }}
      />
    );
  }
  return (
    <article className="flex flex-col gap-4 rounded-[16px] border border-[#dbe0d9] bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="flex min-w-0 flex-1 basis-[280px] flex-col gap-1">
          <h3 className="font-display font-bold text-[18px]">
            <button type="button" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(!open)} className="cursor-pointer text-left break-words text-[#423926] hover:underline">
              {note.title}
            </button>
          </h3>
          <p className="font-body text-[13px] text-[#596155]">
            Last changed by {note.by} <TimeAgo iso={note.updated_at} />
          </p>
        </div>
        <WhoSees visibility={note.visibility} />
      </div>
      <div id={bodyId} hidden={!open} className="max-w-[760px]">
        <Words text={note.body} />
        <div className="flex flex-wrap gap-x-5 gap-y-2 pt-4">
          <button type="button" onClick={() => setChanging(note)} aria-label={`Change ${note.title}`} className={smallLink}>
            Change
          </button>
          {note.can_delete && (
            <button
              type="button"
              aria-label={`Delete ${note.title}`}
              className={smallLink}
              onClick={() =>
                confirm.ask({
                  title: "Delete this note?",
                  body: `“${note.title}” will be gone for everyone, and it can't be brought back.`,
                  confirmLabel: "Delete it",
                  onConfirm: async () => {
                    if (!token) return;
                    await deleteNote(token, note.id);
                    toast.success("Note deleted.");
                    onChanged();
                  },
                })
              }
            >
              Delete
            </button>
          )}
        </div>
      </div>
      {confirm.dialog}
    </article>
  );
}

function NoteForm({ id, label, start, canKeepPrivate, save, onClose }: { id: string; label: string; start: NoteWords; canKeepPrivate: boolean; save: (note: NoteWords) => Promise<void>; onClose: (saved: boolean) => void }) {
  const toast = useToast();
  const confirm = useConfirm();
  const form = useFormSubmit({ idPrefix: `note-${id}-`, fields: { title: "Title", body: "Note" } });
  const [values, setValues] = useState<NoteWords>({ title: start.title, body: start.body, visibility: start.visibility });
  const changed = values.title !== start.title || values.body !== start.body;

  // The browser asks before a reload or a closed tab loses what was typed.
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  function cancel() {
    if (!changed) return onClose(false);
    confirm.ask({ title: "Leave without saving?", body: "What you typed will be lost.", confirmLabel: "Leave", cancelLabel: "Keep writing", onConfirm: () => onClose(false) });
  }

  return (
    <form
      aria-label={label}
      onSubmit={form.handleSubmit(async () => {
        await save(values);
        toast.success("Note saved.");
        onClose(true);
      })}
      className="flex flex-col gap-4 rounded-[16px] border border-[#9ca889] bg-white p-5"
    >
      <ErrorSummary {...form.summary} />
      <FormField label="Title" {...form.field("title")} value={values.title} maxLength={160} onChange={(e) => setValues((v) => ({ ...v, title: e.target.value }))} />
      <FormField as="textarea" label="Note" hint="Put two stars around words to make them **bold**." {...form.field("body")} value={values.body} maxLength={30000} rows={14} onChange={(e) => setValues((v) => ({ ...v, body: e.target.value }))} />
      <VisibilityField name={`note-${id}-visibility`} value={values.visibility} onChange={(visibility) => setValues((v) => ({ ...v, visibility }))} canKeepPrivate={canKeepPrivate} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={form.submitting} className={primaryButton}>
          {form.submitting ? "Saving…" : "Save the note"}
        </button>
        <button type="button" disabled={form.submitting} onClick={cancel} className={secondaryButton}>
          Cancel
        </button>
      </div>
      {confirm.dialog}
    </form>
  );
}
