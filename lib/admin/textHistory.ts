/**
 * The history of a listing's reviewed words (PLAN §11), for /admin/businesses/[id]: the
 * owner's own versions, what was published and by whom ("admin", never a name), and an
 * edit still waiting. From GET /admin/businesses/:id/full's `text_edits` (the latest few
 * per field). Admins only: owners never see this.
 */
import { isReviewedField, type ReviewedField } from "../listing/textReview";

export interface AdminTextEdit {
  id: number;
  /** "admin": a direct edit on this page, recorded as history only. */
  source: "owner" | "admin";
  field: ReviewedField;
  kind: "new" | "change";
  status: "in_review" | "published" | "dismissed" | "withdrawn";
  /** The owner's own words; null for an admin's edit. */
  owner_value: string | null;
  /** What went live, when published. */
  published_value: string | null;
  review_note: string | null;
  submitted_at: string;
  reviewed_at: string | null;
}

const STATUSES = ["in_review", "published", "dismissed", "withdrawn"] as const;
type Raw = Record<string, unknown>;
const isRecord = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): string | null => (typeof value === "string" ? value : null);

export function readAdminTextEdits(value: unknown): AdminTextEdit[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).flatMap((row) => {
    if (typeof row.id !== "number" || !isReviewedField(row.field)) return [];
    const status = STATUSES.find((s) => s === row.status);
    if (!status) return [];
    return [
      {
        id: row.id,
        source: row.source === "admin" ? "admin" : "owner",
        field: row.field,
        kind: row.kind === "new" ? "new" : "change",
        status,
        owner_value: str(row.owner_value),
        published_value: str(row.published_value),
        review_note: str(row.review_note),
        submitted_at: str(row.submitted_at) ?? "",
        reviewed_at: str(row.reviewed_at),
      },
    ];
  });
}

/** One field's edits, newest first. */
export function historyOf(edits: readonly AdminTextEdit[], field: ReviewedField): AdminTextEdit[] {
  return edits.filter((edit) => edit.field === field).sort((a, b) => b.id - a.id);
}

/** The owner's edit waiting for review, if any. */
export function waitingEdit(edits: readonly AdminTextEdit[], field: ReviewedField): AdminTextEdit | null {
  return edits.find((edit) => edit.field === field && edit.source === "owner" && edit.status === "in_review") ?? null;
}

/** The owner's latest own words for the field (kept even when not published). */
export function ownersVersion(edits: readonly AdminTextEdit[], field: ReviewedField): string | null {
  return historyOf(edits, field).find((edit) => edit.source === "owner" && edit.owner_value !== null)?.owner_value ?? null;
}

const same = (a: string | null, b: string | null) => (a ?? "").trim() === (b ?? "").trim();

/** "Dec 6", with the year when it isn't this year. */
export function shortDate(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const withYear = date.getFullYear() !== now.getFullYear();
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(withYear ? { year: "numeric" } : {}) });
}

/** "Published by admin · Dec 6", "Owner's edit, published (polished) · Dec 5", … */
export function historyLabel(edit: AdminTextEdit, now: Date = new Date()): string {
  const when = shortDate(edit.reviewed_at ?? edit.submitted_at, now);
  let what: string;
  if (edit.source === "admin") what = "Published by admin";
  else if (edit.status === "published") what = same(edit.published_value, edit.owner_value) ? "Owner's edit, published" : "Owner's edit, published (polished)";
  else if (edit.status === "dismissed") what = "Owner's edit, not published";
  else if (edit.status === "withdrawn") what = "Owner's edit, withdrawn by the owner";
  else what = "Owner's edit, waiting for review";
  return when ? `${what} · ${when}` : what;
}
