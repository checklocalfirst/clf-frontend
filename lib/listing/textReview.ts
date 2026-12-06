/**
 * Editorial review of listing text (PLAN §11), from the owner's side. Owners own the
 * facts and save them at once; once a listing has been live, changes to its words (name,
 * About, Meet the owner, timeline text) wait for our team, and the live text stays until
 * then. GET /businesses/me says which fields have an edit in review, or one that wasn't
 * published, in `text_edits`.
 */
import { apiFetch } from "@/lib/api";

export const REVIEWED_FIELDS = [
  "name",
  "description",
  "about_owner",
  "timeline_description_1",
  "timeline_description_2",
  "timeline_description_3",
] as const;
export type ReviewedField = (typeof REVIEWED_FIELDS)[number];

/** The field names owners know (the wizard's step titles). */
export const REVIEWED_FIELD_LABELS: Readonly<Record<ReviewedField, string>> = {
  name: "Business name",
  description: "About your business",
  about_owner: "Meet the owner",
  timeline_description_1: "Timeline, first milestone",
  timeline_description_2: "Timeline, second milestone",
  timeline_description_3: "Timeline, third milestone",
};

export function isReviewedField(value: unknown): value is ReviewedField {
  return typeof value === "string" && (REVIEWED_FIELDS as readonly string[]).includes(value);
}

/** The owner's own edit of one field: waiting for review, or reviewed and not published. */
export interface OwnerTextEdit {
  id: number;
  field: ReviewedField;
  status: "in_review" | "dismissed";
  /** The owner's words. */
  value: string;
  submitted_at: string;
  /** Why it wasn't published (also emailed); null while in review. */
  note: string | null;
}

export type OwnerTextEdits = Partial<Record<ReviewedField, OwnerTextEdit>>;

type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);

/** Reads `text_edits` from GET /businesses/me; anything unexpected is left out. */
export function readOwnerTextEdits(value: unknown): OwnerTextEdits {
  const edits: OwnerTextEdits = {};
  if (!isRecord(value)) return edits;
  for (const field of REVIEWED_FIELDS) {
    const edit = value[field];
    if (!isRecord(edit) || typeof edit.id !== "number" || typeof edit.value !== "string") continue;
    if (edit.status !== "in_review" && edit.status !== "dismissed") continue;
    edits[field] = {
      id: edit.id,
      field,
      status: edit.status,
      value: edit.value,
      submitted_at: typeof edit.submitted_at === "string" ? edit.submitted_at : "",
      note: typeof edit.note === "string" && edit.note.trim() ? edit.note : null,
    };
  }
  return edits;
}

/** The text a field's box should start with: the owner's edit in review, else what's live. */
export function draftText(live: string | null | undefined, edit: OwnerTextEdit | undefined): string {
  return edit?.status === "in_review" ? edit.value : (live ?? "");
}

const words = (text: string | null | undefined) => (text ?? "").trim().replace(/\s+/g, " ");

/**
 * What saving a field's text means on a listing whose words are reviewed. The API keeps
 * an edit open when the owner types the live text back, so in that case the website
 * withdraws the edit instead of sending the text.
 */
export function planTextSave(
  value: string,
  live: string | null | undefined,
  edit: OwnerTextEdit | undefined
): { send: boolean; withdraw: number | null } {
  const open = edit?.status === "in_review" ? edit : undefined;
  if (open && words(value) && words(value) === words(live)) return { send: false, withdraw: open.id };
  return { send: true, withdraw: null };
}

/** Takes back an edit that's in review; the live text stays. Repeating it is fine. */
export function withdrawTextEdit(token: string, slug: string, editId: number): Promise<unknown> {
  return apiFetch<unknown>(`/businesses/${encodeURIComponent(slug)}/text-edits/${editId}/withdraw`, {
    method: "POST",
    token,
  });
}
