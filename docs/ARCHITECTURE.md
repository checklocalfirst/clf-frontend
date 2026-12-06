# Architecture

How the website works, for someone picking it up cold. The API repo (`checklocalfirst/checklocalfirst`) has the matching document for the server side.

```
 Browser ──► Vercel (this Next.js app) ──► CLF API (Express on Render) ──► Supabase (Postgres, Auth, Storage)
    │                                            │                    └──► Stripe
    └──────── Stripe.js (card form) ─────────────┘ (webhooks)
```

The website holds no secrets and never talks to the database. Everything goes through the API, except the card form (Stripe.js directly).

## Request flow

**Public pages** (`/`, `/businesses/[slug]`, `/search`, `/sitemap.xml`) are server components. They call the API from Vercel's servers through `lib/api.ts` and send finished HTML.
- The home page is static and revalidates every 60 seconds. If the API is down it renders without listings rather than failing.
- Listing and search pages render on each request.
- Optional extras (photos, categories, discounts) use `.catch(() => [])`, so one slow call can't take a page down.

**Dashboards** (`/account`, `/dashboard`, `/admin`) are client components behind `RequireAuth`. They fetch in the browser with the signed-in person's token, usually with `useApiResource` (loading/error/refetch) from `lib/useApiResource.ts`.

**`lib/api.ts` (`apiFetch`)** is the only way to call the API:
- It adds `Content-Type` and `Authorization: Bearer <token>`.
- It unwraps `{ success, data }`.
- It turns every failure into an `ApiError`, described below.

Small typed wrappers per area (`lib/directory.ts`, `lib/business-dashboard.ts`, `lib/admin/*`, `lib/users.ts`) keep URLs out of pages.

### Errors

The API's error body (contract §1 in the weekend plan):

```json
{ "success": false, "error": "Please check the highlighted fields.", "code": "VALIDATION_FAILED",
  "fields": { "phone": "Enter a 10-digit US phone number." } }
```

`parseApiError` builds an `ApiError` with these parts:
- `status`
- `code`, e.g. `EMAIL_TAKEN`, `PREMIUM_REQUIRED`, `RATE_LIMITED`
- `message`
- `fields`: one message per field, with dotted keys for nesting (`hours.monday.open`)
- `formErrors`: messages that aren't tied to a field

It also reads the two older shapes:
- `details.fieldErrors`, which the API sends for one release for older websites.
- The original shape, where every message was nested under `body` with no field names.

A 429 always gets a "slow down" message. A request that never reached the server becomes status `0`, `NETWORK_ERROR`.

### Forms

Every form uses the same three pieces:

| Piece | Job |
|---|---|
| `useFormSubmit` (`lib/useFormSubmit.ts`) | Tracks `submitting` and blocks double submits. Catches whatever the submit throws, puts field messages next to fields and everything in the summary, then focuses the first problem. |
| `ErrorSummary` (`components/ErrorSummary.tsx`) | The red box at the top of the form, with links to each field. It is announced to screen readers. |
| `FormField` (`components/FormField.tsx`) | Label, input and message, with `aria-invalid` and `aria-describedby`. It can clean a value on blur (`normalize`). |

The rule that fixed the "nothing happens when I press submit" bug: **an error is never dropped.** If a message names a field the form doesn't show, or names no field at all, it still appears in the summary.

Validation in the browser goes through the same path: `throw ApiError.validation({ phone: "…" })`.

`lib/normalize.ts` mirrors the API's input rules (phone, email, state, ZIP, website, Instagram/Facebook, blank-to-null). Forms use it twice:
- on blur, to show the cleaned value, e.g. `(775) 555-0142`
- before sending, to send what the API stores, e.g. `7755550142`

The API stays the authority; both sides test against the same case table (`lib/normalize.cases.ts`).

`useFormDraft` keeps a long form's values in `sessionStorage` (this tab only, never passwords). Business signup uses it until the account exists.

## Auth and sessions

- `POST /auth/login` returns an access token (about 1 hour) plus, from the current API, a `refresh_token` and `expires_at`.
- `lib/session.ts` stores that session in `localStorage["clf_session"]` and tells listeners when it changes.
- `lib/auth.tsx` (`AuthProvider`, `useAuth`, `useToken`) exposes the session to React and follows changes from other tabs.
- When a signed-in request gets a **401**, `apiFetch` calls `POST /auth/refresh` once and retries. Requests that fail together share one refresh.
- If the refresh fails, the session is cleared as "expired", and `AuthProvider` sends the person to `/login?expired=1&next=<where they were>`.
- `next=` only ever accepts a path on this site (`lib/safeRedirect.ts`), so login can't be used to bounce people to another site.

Route protection is client-side (`components/RequireAuth.tsx`), because the session lives in the browser, not in a cookie. **That is a convenience, not security.** The API checks the token and ownership on every request, and Supabase row-level security backs it up.

Storing tokens in `localStorage` means any injected script could read them. So:
- keep dependencies patched;
- never use `dangerouslySetInnerHTML` with user content;
- don't add third-party scripts casually.

## Signup and billing

- **Members:** `/signup` → `POST /auth/signup/user` → `/login?registered=1`. Premium membership is a Stripe subscription started from `/account/membership`.
- **Businesses** sign up account-first at `/signup?type=business` (code in `app/signup/_business/`): Start, Account, Business, Plan, Payment, You're in ("Join 1 of 6" … "6 of 6").
  1. **Start** asks "I own a local business" or "I'm a local shopper" (shoppers go to `/signup`).
  2. **Account**: name, email, mobile phone and password. Checked in the browser; nothing is sent yet.
  3. **Business**: name, how customers find them (`components/listing/LocationFields`; online-only hides the address), then `POST /auth/signup/business`. That creates the login, the user and a draft business with `billing_status: "awaiting_payment"` and returns a session, which is stored, so the owner is now signed in. `EMAIL_TAKEN` sends them back to Account with "Log in instead" and "reset your password" links (never with the email in the URL).
  4. **Plan**: Basic or Premium and an optional promo code → `POST /billing/business/checkout`, which checks the code (`INVALID_COUPON` shows under the field) and returns `client_secret`, `intent_type`, `amount_due_cents` and `discount`.
  5. **Payment**: shows the discount and "Due today", then `StripeCheckout` confirms a PaymentIntent, or a SetupIntent when nothing is due today (e.g. `PILOTBUSINESS`). Then `POST /billing/business/sync`, retried briefly, so the dashboard doesn't wait for the webhook.
  6. **You're in**: "Build your listing" or "Go to my dashboard".
- The order of steps and where a visit resumes are plain functions in `app/signup/_business/flow.ts` (tested in `flow.test.ts`). A reload before the account exists keeps what was typed (not the password). After it exists, a reload or a later sign-in resumes at Plan until the business has paid; a paid owner goes to `/dashboard`.
- If Stripe.js can't load (usually an ad blocker), `StripeCheckout` says so and offers a retry, instead of leaving a dead button.
- The dashboard home shows a banner while billing needs attention: "Finish payment" for `awaiting_payment` (back to the Plan step) and "Update card" for `past_due`.

## Password reset

- `/forgot-password` → `POST /auth/password/forgot`. The answer is the same whether or not the email has an account.
- The email has a link (`/reset-password?token_hash=…`) and a code. `/reset-password` with a token asks only for the new password; without one it asks for the email, the code and the new password.
- **Nothing is verified until the person presses the button** (`POST /auth/password/reset`). Email security scanners open links to check them, so a link verified on page load could be used up before its owner sees it. A test guards this.
- The API answers with a session, so the person is signed in and goes straight to their home. `TOKEN_INVALID` offers a new link.

## Building a listing

The listing wizard lives at `/dashboard/listing/<step>` (`components/listing/`):

| Step | Saves |
|---|---|
| `about`, `owner` | `description`, `about_owner` (also autosaved while typing) |
| `categories` | `PUT /businesses/:slug/categories` (1–3, plus the one shown on the card) |
| `contact` | phone, email, `show_phone`, `show_email`, the private contact |
| `hours` | `show_hours`, and the week through the shared `HoursEditor` when shown |
| `links` | website, Instagram, Facebook, Yelp |
| `keywords` | services, added and removed one at a time |
| `timeline` | Premium only; skipped for Basic |
| `discount` | keep the welcome offer or write one (`DiscountFields`, shared with `/dashboard/discounts`) |
| `photos` | a summary and a link to `/dashboard/photos` |
| `review` | the checklist, then `POST /businesses/:slug/submit` |

- `business` (name, how customers find you, address) sits outside the numbered steps: it's asked at signup and linked from the checklist.
- Each step is a small component that reads the listing from `useWizard()` and sends **only its own fields** in a partial `PUT /businesses/:slug` when the owner presses Continue (tested in `steps.test.tsx`). Then the listing is re-read, so the checklist and later steps see the change.
- Step order, which completeness item each step fixes and "Continue setup" (`nextUnfinishedStep`) are in `lib/listing/steps.ts`. The checklist itself comes from the API's `completeness`.
- `/dashboard/profile` and `/dashboard/services` redirect into the wizard. There is one editor per field: categories, keywords, hours and discounts each have one component, used everywhere that field is edited.

## Words owners and visitors see

From the weekend plan (§10.3 and §10.3a):
- Never name a person: "our team" or "the Check Local First team". Never promise a time.
- Photos waiting for review are **"In review"**; the others are "Approved" and "Not approved" (with "We've emailed you the details."). Reviewer notes are emailed, never shown on the page.
- Where a listing has no approved photo, `components/listing/ListingPhotoPlaceholder` shows **"Photo in review"** when `has_photos_in_review` is true and "Photos coming soon" otherwise. Cards, search results and the listing page all use it.

## Photos

- Owners upload from `/dashboard/photos`; admins from `/admin/businesses/[id]/photos`.
- Images are compressed in the browser first (`lib/compressImage.ts`), then sent as `FormData` to the API, which stores them in Supabase Storage.
- Public pages show only approved photos, and the placeholder above when there are none. The listing page skips the photo request when the API says `has_approved_photos: false`.
- Images are served through Next's image optimiser. `next.config.ts` allows only Supabase Storage as a remote host and keeps the number of sizes small, because Vercel bills per transformation.

## Public listing page

`/businesses/[slug]` shows only what the owner chose to show (`lib/listing/publicDetails`): no Call button when the phone is hidden, no hours button when hours are hidden, and no street address or map for online-only businesses or hidden addresses. An unknown slug is a real HTTP 404, which needs no `loading.tsx` (or other Suspense boundary) above the page: once streaming has started, Next can only send 200.

## Email

The website sends no email itself:
- Account and billing emails come from the API (one `sendEmail` module, Resend in production, logged to the console in development).
- Password-reset emails come from the API too (`POST /auth/password/forgot`).
- The footer newsletter form posts to `POST /newsletter`.
