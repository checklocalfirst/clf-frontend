import { apiFetch } from "./api";
import { readSession } from "./session";

const LAST_SEEN_KEY = "clf_last_seen";
/** Coming back after this long is a new visit. */
const NEW_VISIT_AFTER_MS = 30 * 60 * 1000;

/**
 * Counts a visit to the site, for the admin Home page: once when someone arrives, and again
 * only if they come back after half an hour. Only a daily total is kept, nothing about the
 * visitor. Admins, the team and automated browsers aren't counted. Never throws.
 */
export function countVisit(now = Date.now()): void {
  try {
    const type = readSession()?.accountType;
    if (navigator.webdriver || type === "admin" || type === "team") return;
    const last = Number(localStorage.getItem(LAST_SEEN_KEY));
    localStorage.setItem(LAST_SEEN_KEY, String(now));
    if (now - last < NEW_VISIT_AFTER_MS) return;
    void apiFetch("/visits", { method: "POST" }).catch(() => {});
  } catch {
    // Storage is blocked in this browser, so a visit couldn't be told from a page view.
  }
}
