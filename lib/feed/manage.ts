/** Local Feed posts behind the scenes: an owner's own posts, and the admin's review list. */
import { apiFetch } from "../api";
import type { PhotoDetails } from "../compressImage";
import { appendPhotoDetails } from "../photos/photoForm";

/** Instagram's own limit. Must match the API's (feed.schemas.ts). */
export const MAX_CAPTION = 2200;

/** pending: waiting for us to look. live: on the feed. hidden: turned down or taken off. */
export type PostStatus = "pending" | "live" | "hidden";

export interface ManagedPost {
  id: number;
  caption: string | null;
  status: PostStatus;
  /** Why it isn't on the feed, in the admin's words. */
  review_note: string | null;
  posted_at: string;
  created_at: string;
  /** A signed link that expires while the post waits; null when the file is missing. */
  photos: { url: string | null; alt_text: string | null }[];
}

export interface AdminPost extends ManagedPost {
  business: { id: number; name: string; slug: string } | null;
}

const ownPosts = (slug: string) => `/businesses/${encodeURIComponent(slug)}/feed-posts`;

export function getMyPosts(token: string, slug: string): Promise<ManagedPost[]> {
  return apiFetch<ManagedPost[]>(ownPosts(slug), { token });
}

export interface NewPost {
  photo: File;
  details: PhotoDetails | null;
  caption: string;
  altText: string;
}

export function createPost(token: string, slug: string, { photo, details, caption, altText }: NewPost): Promise<ManagedPost> {
  const form = new FormData();
  form.append("photo", photo);
  form.append("caption", caption);
  if (altText.trim()) form.append("alt_text", altText);
  appendPhotoDetails(form, details && { ...details, blurDataUrl: null }, { withThumbnail: false });
  return apiFetch<ManagedPost>(ownPosts(slug), { method: "POST", token, body: form });
}

export function deleteMyPost(token: string, slug: string, id: number): Promise<unknown> {
  return apiFetch(`${ownPosts(slug)}/${id}`, { method: "DELETE", token });
}

export function getPostsForAdmin(token: string, status: PostStatus): Promise<AdminPost[]> {
  return apiFetch<AdminPost[]>(`/admin/feed-posts?status=${status}`, { token });
}

export function approvePost(token: string, id: number): Promise<ManagedPost> {
  return apiFetch<ManagedPost>(`/admin/feed-posts/${id}/approve`, { method: "POST", token });
}

export function hidePost(token: string, id: number, note: string): Promise<ManagedPost> {
  return apiFetch<ManagedPost>(`/admin/feed-posts/${id}/hide`, { method: "POST", token, body: JSON.stringify(note.trim() ? { note } : {}) });
}
