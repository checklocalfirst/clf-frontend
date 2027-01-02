/**
 * The message board and to-do lists on Team home (/team/updates and /team/todos on the API).
 *
 * Everyone ticks each message as read, and a team account's to-do list stays shut until they
 * have; the API holds the list back until then. Write-ups Claude drafts wait for an admin's OK
 * before the team sees them.
 */
import { apiFetch } from "../api";

export interface BoardReply {
  id: number;
  by: string;
  body: string;
  at: string;
  can_remove: boolean;
}

export interface BoardUpdate {
  id: number;
  title: string;
  body: string;
  source: "person" | "claude";
  by: string;
  posted_at: string;
  edited_at: string | null;
  can_edit: boolean;
  /** Whether you've ticked it. False for your own. */
  ticked: boolean;
  replies: BoardReply[];
  /** First names of who has and hasn't ticked it. Admins only. */
  readers: { read: string[]; waiting: string[] } | null;
}

export interface BoardDraft {
  id: number;
  title: string;
  body: string;
  created_at: string;
}

export interface BoardPerson {
  user_id: string;
  name: string;
  to_read: number;
  last_checked_in: string | null;
  /** False: an admin said they haven't started, so no message waits for them. Null for admins. */
  started: boolean | null;
}

export interface MessageBoard {
  /** Oldest first. */
  to_read: BoardUpdate[];
  /** Ticked, or your own, but somebody else still has to read it. Newest first. */
  earlier: BoardUpdate[];
  /** Read by everyone, so off the board. Newest first. */
  finished: BoardUpdate[];
  last_checked_in: string | null;
  /** Write-ups waiting for an OK. Empty for team accounts. */
  drafts: BoardDraft[];
  /** How far along everyone else is. Empty for team accounts. */
  people: BoardPerson[];
}

export interface Todo {
  id: number;
  title: string;
  /** "2026-12-29" */
  due_date: string | null;
  done_at: string | null;
  /** Who put it on the list, when it wasn't the person themselves. */
  from: string | null;
  can_remove: boolean;
  /** The campaign it's a job for. */
  campaign_id: number | null;
  /** The posts it's for. */
  posts: { id: number; title: string }[];
}

export interface TodoLists {
  /** True until a team account has ticked every message. `mine` is empty then. */
  locked: boolean;
  open_count: number;
  mine: Todo[];
  /** Everyone else's lists. Empty for team accounts. */
  others: { user_id: string; name: string; todos: Todo[] }[];
}

export interface Message {
  title: string;
  body: string;
}

export const getBoard = (token: string) => apiFetch<MessageBoard>("/team/updates", { token });
export const getBoardCounts = (token: string) => apiFetch<{ to_read: number; drafts: number }>("/team/updates/counts", { token });
export const getTodoLists = (token: string) => apiFetch<TodoLists>("/team/todos", { token });

const send = (method: "POST" | "PUT" | "DELETE", path: string, token: string, body?: object): Promise<unknown> =>
  apiFetch(`/team${path}`, { method, token, body: body && JSON.stringify(body) });

export const postMessage = (token: string, message: Message) => send("POST", "/updates", token, message);
/** `readAgain` clears everyone's ticks, for a change that matters. */
export const editMessage = (token: string, id: number, message: Message, readAgain: boolean) => send("PUT", `/updates/${id}`, token, { ...message, read_again: readAgain });
export const removeMessage = (token: string, id: number) => send("DELETE", `/updates/${id}`, token);
/** An admin's OK. Sends the words on screen, so the team sees exactly what was read. */
export const shareDraft = (token: string, id: number, { title, body }: Message) => send("POST", `/updates/${id}/share`, token, { title, body });
export const skipDraft = (token: string, id: number) => send("POST", `/updates/${id}/skip`, token);

/** Ticks a message, up to the newest reply on screen, so a reply that just came in isn't missed. */
export const tickMessage = (token: string, { id, replies }: Pick<BoardUpdate, "id" | "replies">) =>
  send("PUT", `/updates/${id}/read`, token, { last_reply_id: Math.max(0, ...replies.map((reply) => reply.id)) });
export const untickMessage = (token: string, id: number) => send("DELETE", `/updates/${id}/read`, token);

export const addReply = (token: string, id: number, body: string) => send("POST", `/updates/${id}/replies`, token, { body });
export const removeReply = (token: string, id: number, replyId: number) => send("DELETE", `/updates/${id}/replies/${replyId}`, token);

/** Until someone has started, messages drop off the board without waiting for them. */
export const setStarted = (token: string, userId: string, started: boolean) => send("PUT", `/members/${userId}/started`, token, { started });

/** No `assigned_to`: your own list. */
export const addTodo = (token: string, todo: { title: string; due_date?: string; assigned_to?: string; campaign_id?: number; post_ids?: number[] }) => send("POST", "/todos", token, todo);
export const setTodoDone = (token: string, id: number, done: boolean) => send("PUT", `/todos/${id}/done`, token, { done });
export const removeTodo = (token: string, id: number) => send("DELETE", `/todos/${id}`, token);

/**
 * Things in a message the whole team shouldn't read: money, email addresses, phone numbers.
 * Only a nudge to look again; it can't catch everything.
 */
export function privateDetails({ title, body }: Message): string[] {
  const text = `${title}\n${body}`;
  return [
    /\$\s?\d/.test(text) && "a dollar amount",
    /[^\s@]+@[^\s@]+\.[a-z]{2,}/i.test(text) && "an email address",
    /(?<!\d)(?:\(\d{3}\)\s?|\d{3}[-. ])\d{3}[-. ]\d{4}(?!\d)/.test(text) && "a phone number",
  ].filter((found) => found !== false);
}

const BOARD_CHANGED_EVENT = "clf:team-board-changed";

/** Call after a tick, post or OK, so the count beside Team home in the menu follows. */
export function notifyBoardChanged(): void {
  window.dispatchEvent(new Event(BOARD_CHANGED_EVENT));
}

/** Runs `listener` on every notifyBoardChanged(); returns the unsubscribe. */
export function onBoardChanged(listener: () => void): () => void {
  window.addEventListener(BOARD_CHANGED_EVENT, listener);
  return () => window.removeEventListener(BOARD_CHANGED_EVENT, listener);
}
