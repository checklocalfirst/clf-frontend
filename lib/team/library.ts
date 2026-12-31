/**
 * Files and Notes in the team dashboard (/team/files and /team/notes on the API), in place of
 * Google Drive.
 *
 * Each one is for everyone on the team, or for only Tessa. The API leaves private ones out for
 * everybody else, other admins included, so the website never has to hide one.
 */
import { apiFetch, apiFetchFile } from "../api";

export type Visibility = "private" | "team";

export interface TeamFile {
  id: number;
  name: string;
  size_bytes: number;
  visibility: Visibility;
  /** Who added it. */
  by: string;
  created_at: string;
  can_change: boolean;
}

export interface TeamNote {
  id: number;
  title: string;
  body: string;
  visibility: Visibility;
  /** Sent back with a save, so it can't wipe out someone else's. */
  version: number;
  /** Who saved it last. */
  by: string;
  updated_at: string;
  can_delete: boolean;
}

export type NoteWords = Pick<TeamNote, "title" | "body" | "visibility">;

/** `can_keep_private`: whether you may choose "Only Tessa". */
export const listFiles = (token: string) => apiFetch<{ files: TeamFile[]; can_keep_private: boolean }>("/team/files", { token });
export const listNotes = (token: string) => apiFetch<{ notes: TeamNote[]; can_keep_private: boolean }>("/team/notes", { token });

/** What the file picker offers. The API decides, by looking inside the file. */
export const FILE_ENDINGS = ".pdf,.docx,.xlsx,.pptx,.csv,.txt,.md,.jpg,.jpeg,.png,.webp";

export function addFile(token: string, file: File, visibility: Visibility): Promise<unknown> {
  const form = new FormData();
  form.append("name", file.name);
  form.append("visibility", visibility);
  form.append("file", file);
  return apiFetch("/team/files", { method: "POST", token, body: form });
}

export const changeFile = (token: string, id: number, change: { name: string; visibility: Visibility }) => apiFetch(`/team/files/${id}`, { method: "PUT", token, body: JSON.stringify(change) });
export const deleteFile = (token: string, id: number) => apiFetch(`/team/files/${id}`, { method: "DELETE", token });

/** Saves the file to the person's device. There's no link to copy: only someone signed in who may see it gets it. */
export async function downloadFile(token: string, { id, name }: Pick<TeamFile, "id" | "name">): Promise<void> {
  const url = URL.createObjectURL(await apiFetchFile(`/team/files/${id}/content`, { token }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Safari reads it a moment after the click.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export const addNote = (token: string, note: NoteWords) => apiFetch<{ id: number }>("/team/notes", { method: "POST", token, body: JSON.stringify(note) });
export const changeNote = (token: string, id: number, note: NoteWords, version: number) => apiFetch(`/team/notes/${id}`, { method: "PUT", token, body: JSON.stringify({ ...note, version }) });
export const deleteNote = (token: string, id: number) => apiFetch(`/team/notes/${id}`, { method: "DELETE", token });

/** "820 bytes", "41 KB", "1.2 MB". */
export function fileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/** Whether every word typed is somewhere in the text. */
export function hasWords(text: string, typed: string): boolean {
  const inText = text.toLowerCase();
  return typed.toLowerCase().split(/\s+/).every((word) => inText.includes(word));
}
