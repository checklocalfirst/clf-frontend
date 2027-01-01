/**
 * The website's half of the quiet bot check on public forms (the API's half:
 * api/lib/botCheck.ts). When a form opens we ask the API for a signed token and send it
 * back with the form; the API refuses a form with no token, or one filled in within 2
 * seconds. <BotTrap> is a box people never see: only a script fills it in.
 *
 * If the token can't be fetched the form is still sent, and the API says what to do.
 */
import { apiFetch } from "./api";

export const TRAP_FIELD = "clf_leave_blank";

/** A little over the API's 2 seconds. People rarely wait: typing takes longer. */
const MIN_AGE_MS = 2_200;
/** Well inside the API's 24 hours, so a form left open all day still works. */
const REFRESH_AFTER_MS = 12 * 60 * 60 * 1000;

let current: { token: string; at: number } | null = null;
let pending: Promise<void> | null = null;

/** Call when a form opens (or gets focus). Safe to call again. */
export function prepareBotCheck(): Promise<void> {
  if (current && Date.now() - current.at < REFRESH_AFTER_MS) return Promise.resolve();
  pending ??= apiFetch<{ token?: string } | null>("/auth/form-token", { cache: "no-store" })
    .then((data) => {
      current = data?.token ? { token: data.token, at: Date.now() } : null;
    })
    .catch(() => {
      current = null;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}

/** `body` plus what the API's bot check needs. `form` is the submitted form, for its <BotTrap>. */
export async function withBotCheck<T extends object>(body: T, form: HTMLFormElement): Promise<T> {
  const trap = String(new FormData(form).get(TRAP_FIELD) ?? "");
  await prepareBotCheck();
  const wait = current ? current.at + MIN_AGE_MS - Date.now() : 0;
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  return {
    ...body,
    ...(current ? { form_token: current.token } : {}),
    ...(trap ? { [TRAP_FIELD]: trap } : {}),
  };
}

/** Tests only: forget the token. */
export function resetBotCheck(): void {
  current = null;
  pending = null;
}
