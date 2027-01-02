"use client";

import { FileImage, FileSpreadsheet, FileText } from "lucide-react";
import { useRef, useState } from "react";
import TimeAgo from "@/components/admin/TimeAgo";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import ErrorSummary from "@/components/ErrorSummary";
import FormField from "@/components/FormField";
import { LoadError, primaryButton, secondaryButton } from "@/components/team/social/shared";
import { useToken } from "@/lib/auth";
import { addFile, changeFile, deleteFile, downloadFile, FILE_ENDINGS, fileSize, hasWords, listFiles, type TeamFile, type Visibility } from "@/lib/team/library";
import { useApiResource } from "@/lib/useApiResource";
import { useFormSubmit } from "@/lib/useFormSubmit";
import { FilterBar, PageTitle, smallLink, VisibilityField, WhoSees, type Shown } from "./shared";

const messageOf = (err: unknown) => (err instanceof Error ? err.message : "That didn't work. Refresh the page and try again.");

/** The team's documents, in place of Google Drive. */
export default function FilesView() {
  const { data, error, refetch } = useApiResource(listFiles);
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState<Shown>("all");

  const files = data?.files.filter((file) => (shown === "all" || file.visibility === shown) && hasWords(`${file.name} ${file.by}`, typed.trim())) ?? [];
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Files" script="A place for everything." photo="/membership/waste-less-shop-inside.jpg">Word documents, PDFs, spreadsheets and pictures the team needs to keep.</PageTitle>
      {error && <LoadError message={error} retry={refetch} />}
      {!data && !error && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {data && (
        <>
          <AddFiles canKeepPrivate={data.can_keep_private} onAdded={refetch} />
          {data.files.length > 0 && <FilterBar what="files" typed={typed} onType={setTyped} shown={shown} onShow={setShown} canKeepPrivate={data.can_keep_private} />}
          {files.length === 0 ? (
            <p role="status" className="font-body text-[15px] text-[#596155]">
              {data.files.length === 0 ? "No files yet. Add the first one above." : "No files match. Try fewer words."}
            </p>
          ) : (
            <ul aria-label="Files" className="flex flex-col divide-y divide-[#dbe0d9] rounded-[16px] border border-[#dbe0d9] bg-white">
              {files.map((file) => (
                <li key={file.id} className="p-4">
                  <FileRow file={file} canKeepPrivate={data.can_keep_private} onChanged={refetch} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function AddFiles({ canKeepPrivate, onAdded }: { canKeepPrivate: boolean; onAdded: () => void }) {
  const token = useToken();
  const toast = useToast();
  const picker = useRef<HTMLInputElement>(null);
  const [visibility, setVisibility] = useState<Visibility>(canKeepPrivate ? "private" : "team");
  const [adding, setAdding] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  async function add(files: File[]) {
    if (!token || files.length === 0) return;
    const failed: string[] = [];
    setProblems([]);
    // One at a time, so one that can't be added doesn't stop the others.
    for (const [index, file] of files.entries()) {
      setAdding(files.length === 1 ? `Adding ${file.name}…` : `Adding ${index + 1} of ${files.length}…`);
      await addFile(token, file, visibility).catch((err: unknown) => failed.push(`${file.name}: ${messageOf(err)}`));
    }
    const added = files.length - failed.length;
    setAdding(null);
    setProblems(failed);
    // Back to private, so one shared file doesn't share the next one by accident.
    if (canKeepPrivate) setVisibility("private");
    if (added > 0) {
      toast.success(added === 1 ? "File added." : `${added} files added.`);
      onAdded();
    }
  }

  return (
    <section aria-label="Add files" className="flex flex-col gap-4 rounded-[16px] border border-[#dbe0d9] bg-[#faf6e9] p-5">
      <VisibilityField name="add-visibility" value={visibility} onChange={setVisibility} canKeepPrivate={canKeepPrivate} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <input
          ref={picker}
          type="file"
          multiple
          accept={FILE_ENDINGS}
          aria-label="Choose files"
          tabIndex={-1}
          className="sr-only"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = ""; // so the same file can be chosen again
            void add(files);
          }}
        />
        <button type="button" disabled={adding !== null} onClick={() => picker.current?.click()} className={primaryButton}>
          Add files
        </button>
        <p role="status" className="font-body text-[14px] text-[#596155]">
          {adding ?? "Up to 10 MB each."}
        </p>
      </div>
      {problems.length > 0 && (
        <div role="alert" className="font-body text-[14px] text-red-700">
          <p className="font-semibold">{problems.length === 1 ? "This file wasn't added:" : "These files weren't added:"}</p>
          <ul className="list-disc pl-5">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

function KindIcon({ name }: { name: string }) {
  const Icon = /\.(xlsx|csv)$/i.test(name) ? FileSpreadsheet : /\.(jpe?g|png|webp)$/i.test(name) ? FileImage : FileText;
  return <Icon aria-hidden size={24} strokeWidth={1.6} className="mt-0.5 flex-shrink-0 text-[#6b7d67]" />;
}

function FileRow({ file, canKeepPrivate, onChanged }: { file: TeamFile; canKeepPrivate: boolean; onChanged: () => void }) {
  const token = useToken();
  const toast = useToast();
  const confirm = useConfirm();
  const [changing, setChanging] = useState(false);
  const [getting, setGetting] = useState(false);

  if (changing) {
    return (
      <ChangeFile
        file={file}
        canKeepPrivate={canKeepPrivate}
        onClose={(saved) => {
          setChanging(false);
          if (saved) onChanged();
        }}
      />
    );
  }

  async function download() {
    if (!token) return;
    setGetting(true);
    await downloadFile(token, file).catch((err: unknown) => toast.error(messageOf(err)));
    setGetting(false);
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-1 basis-[280px] gap-3">
        <KindIcon name={file.name} />
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="font-body font-semibold text-[16px] break-words text-[#423926]">{file.name}</h3>
          <p className="font-body text-[13px] text-[#596155]">
            {fileSize(file.size_bytes)}, added by {file.by} <TimeAgo iso={file.created_at} />
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <WhoSees visibility={file.visibility} />
        <button type="button" disabled={getting} onClick={download} aria-label={`Download ${file.name}`} className={smallLink}>
          {getting ? "Getting it…" : "Download"}
        </button>
        {file.can_change && (
          <>
            <button type="button" onClick={() => setChanging(true)} aria-label={`Change ${file.name}`} className={smallLink}>
              Change
            </button>
            <button
              type="button"
              aria-label={`Delete ${file.name}`}
              className={smallLink}
              onClick={() =>
                confirm.ask({
                  title: "Delete this file?",
                  body: `“${file.name}” will be gone for everyone, and it can't be brought back.`,
                  confirmLabel: "Delete it",
                  onConfirm: async () => {
                    if (!token) return;
                    await deleteFile(token, file.id);
                    toast.success("File deleted.");
                    onChanged();
                  },
                })
              }
            >
              Delete
            </button>
          </>
        )}
      </div>
      {confirm.dialog}
    </div>
  );
}

function ChangeFile({ file, canKeepPrivate, onClose }: { file: TeamFile; canKeepPrivate: boolean; onClose: (saved: boolean) => void }) {
  const token = useToken();
  const toast = useToast();
  const form = useFormSubmit({ idPrefix: `file-${file.id}-`, fields: { name: "Name" } });
  const [name, setName] = useState(file.name);
  const [visibility, setVisibility] = useState(file.visibility);
  return (
    <form
      aria-label={`Change ${file.name}`}
      onSubmit={form.handleSubmit(async () => {
        if (!token) return;
        await changeFile(token, file.id, { name, visibility });
        toast.success("Saved.");
        onClose(true);
      })}
      className="flex flex-col gap-4"
    >
      <ErrorSummary {...form.summary} />
      <FormField label="Name" {...form.field("name")} value={name} maxLength={160} onChange={(e) => setName(e.target.value)} />
      <VisibilityField name={`file-${file.id}-visibility`} value={visibility} onChange={setVisibility} canKeepPrivate={canKeepPrivate} />
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={form.submitting} className={primaryButton}>
          {form.submitting ? "Saving…" : "Save"}
        </button>
        <button type="button" disabled={form.submitting} onClick={() => onClose(false)} className={secondaryButton}>
          Cancel
        </button>
      </div>
    </form>
  );
}
