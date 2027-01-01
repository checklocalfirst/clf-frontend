/**
 * Admin outreach emails (PLAN §10.2): preview first, then send with `confirm: true`.
 * The admin pages never send without showing a preview of exactly the same request.
 */
import { apiFetch } from "../api";

export type OutreachKind = "finish_listing" | "sign_in_link" | "finish_signup" | "pilot_survey";

/** Who gets the email. Each kind takes one kind of id. */
export type OutreachAudience =
  | { kind: "finish_listing" | "pilot_survey"; business_ids: number[] }
  | { kind: "sign_in_link"; user_ids: string[] }
  | { kind: "finish_signup"; emails: string[] };

export interface OutreachSkip {
  /** The business id, user id or email that was left out. */
  id: string | number;
  /** Why, in plain English, e.g. "Emailed 2 days ago". */
  reason: string;
  /**
   * Skipped under the 72-hour rule: when they were last sent this email. The page shows
   * it with the same relative-time formatter as its lists (TimeAgo), so the two agree.
   */
  lastSentAt?: string;
}

export interface OutreachPreview {
  /** How many people would get it after skips. */
  count: number;
  skipped: OutreachSkip[];
  /** One rendered example. Null when nobody would get it. */
  sample: { to: string; subject: string; html: string; text: string } | null;
}

export interface OutreachSendResult {
  sent: number;
  skipped: number;
  failed: number;
  /** Who was skipped or failed and why, when the API lists them. */
  skips: OutreachSkip[];
  failures: OutreachSkip[];
}

export function audienceIds(audience: OutreachAudience): (string | number)[] {
  switch (audience.kind) {
    case "finish_listing":
    case "pilot_survey":
      return audience.business_ids;
    case "sign_in_link":
      return audience.user_ids;
    case "finish_signup":
      return audience.emails;
  }
}

export function audienceSize(audience: OutreachAudience): number {
  return audienceIds(audience).length;
}

/** Same people, same email: used to tell whether a preview still matches the selection. */
export function audienceKey(audience: OutreachAudience): string {
  const ids = audienceIds(audience).map(String).sort();
  return `${audience.kind}:${ids.join(",")}`;
}

type JsonRecord = Record<string, unknown>;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readSkips(value: unknown): OutreachSkip[] {
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((item) => ({
    id: typeof item.id === "number" || typeof item.id === "string" ? item.id : "",
    reason: typeof item.reason === "string" ? item.reason : "No reason given",
    ...(typeof item.last_sent_at === "string" ? { lastSentAt: item.last_sent_at } : {}),
  }));
}

function readCount(value: unknown): number {
  if (typeof value === "number") return value;
  return Array.isArray(value) ? value.length : 0;
}

/** PLAN §10.2 says `{ sent, skipped, failed }` without saying whether each is a count or a list; read both. */
export function readSendResult(body: unknown): OutreachSendResult {
  const root = isRecord(body) ? body : {};
  return {
    sent: readCount(root.sent),
    skipped: readCount(root.skipped),
    failed: readCount(root.failed),
    skips: readSkips(root.skipped),
    failures: readSkips(root.failed),
  };
}

export async function previewOutreach(token: string, audience: OutreachAudience): Promise<OutreachPreview> {
  const body = await apiFetch<unknown>("/admin/emails/preview", {
    method: "POST",
    token,
    body: JSON.stringify(audience),
  });
  const root = isRecord(body) ? body : {};
  const sample = isRecord(root.sample) ? root.sample : null;
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  return {
    count: readCount(root.count),
    skipped: readSkips(root.skipped),
    sample: sample
      ? { to: text(sample.to), subject: text(sample.subject), html: text(sample.html), text: text(sample.text) }
      : null,
  };
}

/** Sends for real. Only call this with an audience the admin has just previewed and confirmed. */
export async function sendOutreach(token: string, audience: OutreachAudience): Promise<OutreachSendResult> {
  const body = await apiFetch<unknown>("/admin/emails/send", {
    method: "POST",
    token,
    body: JSON.stringify({ ...audience, confirm: true }),
  });
  return readSendResult(body);
}
