# Architecture

How the website works, for someone picking it up cold. The API repo (`checklocalfirst/checklocalfirst`) has the matching document for the server side.

```
 Browser ──► Vercel (this Next.js app) ──► CLF API (Express on Render) ──► Supabase (Postgres, Auth, Storage)
    │                                            │                    └──► Stripe
    └──────── Stripe.js (card form) ─────────────┘ (webhooks)
```

The website holds no secrets and never talks to the database. Everything goes through the API, except the password-reset pages (Supabase Auth directly) and the card form (Stripe.js directly).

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
- For file uploads it can report progress (`onUploadProgress`). fetch() can't, so those requests go through XMLHttpRequest and come back as a normal `Response`; errors, the envelope and the session refresh work the same.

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

`useFormDraft` keeps a long form's values in `sessionStorage` (this tab only, never passwords). The business signup form uses it.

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
- **Businesses:** `/signup?type=business`.
  1. Owner and business details → `POST /stripe/signup/business/checkout`. That returns a Stripe client secret and a `mode`: `payment`, or `setup` when a coupon makes the first invoice free.
  2. `StripeCheckout` mounts Stripe's Payment Element and confirms the payment or setup.
  3. Stripe's webhook to the API creates the account and emails the owner a link to set a password. Nothing is provisioned by the browser.
- If Stripe.js can't load (usually an ad blocker), `StripeCheckout` says so and offers a retry, instead of leaving a dead button.
- The plan is to move to account-first signup: create the account, then pay, then "Build your listing". See the weekend plan. The pieces above (form hook, drafts, normalisers) are built to be reused by that wizard.

## Photos

Owners' photos go through a private review queue (API migration 042). Nothing an owner uploads is public until an admin approves it.

```
Owner, /dashboard/photos
  pick or drop photos ─► checked and prepared in the browser ─► POST /businesses/:slug/photos
                                                               (private bucket, status "pending")
API emails the admin a "photos waiting" note linking to /admin/photos (no approve buttons in email)
Admin, /admin/photos (or a business's Photos tab)
  approve with a placement, or decline with a note ─► one POST /admin/photos/review per batch
                                                    ─► the API emails each owner once
Owner sees: In review · Approved (with placement) · Not approved ("We've emailed you the details.")
```

**In the browser, before upload** (`preparePhotoForUpload` in `lib/compressImage.ts`):
- The file input accepts JPEG, PNG and WebP only. Leaving HEIC out makes iPhones hand over a JPEG copy.
- A HEIC file that arrives anyway (say, dragged in from a Mac) is converted to JPEG when the browser can decode it (`createImageBitmap`; Safari can). Otherwise the owner is asked to upload from their phone or save it as JPEG.
- Long side under 600 px: refused. Under 1200 px: a warning, but it can still be sent. Over 2400 px: scaled down.
- Photos are sent one at a time, each with its own progress bar and error (`useUploadQueue` in `lib/photos/`), so one bad file never hides what happened to the others.
- At most 20 photos can be in review per business. The API enforces it; the page says so before sending.

**One vocabulary** (`lib/photos/model.ts`), used by the owner page, admin and the dashboard summary:
- Statuses: "In review", "Approved", "Not approved" (`PHOTO_STATUS_LABELS`, `photoStatusLabel`, `describePhotoCounts`).
- Placements: "Main photo", "Owner portrait", "Gallery". The database keeps placement in `business_photos.photo_type` (`listing`, `owner`, `gallery`; admins can also use `timeline`).
- The reviewer's note goes to the owner by email only, never onto the owner's page. `OwnerPhoto` has no note field on purpose.
- Copy owners or visitors read never names a person and never promises a time (PLAN §10.3a).

**Admin review** (`components/admin/PhotoReviewQueue.tsx`, used by `/admin/photos` for every business and by `/admin/businesses/[id]/photos` for one):
- Decisions collect in the browser. Nothing is saved or emailed until "Submit N decisions", which sends them all in one request, so each owner gets one email.
- A decline needs a note, checked in the browser and by the API. Buttons for common reasons fill the note in.
- Afterwards it says what was saved and which owners were emailed. A decision the API didn't save stays on screen with the reason.
- Two photos of one business both set as the main photo (or portrait) get a warning, because only one can hold that place.

**Showing photos** (`components/photos/PhotoThumb.tsx`):
- Photos in review or declined live in a private bucket and are shown through signed URLs that expire after an hour. They're shown with a plain `<img>`: optimising them would only add billed transformations.
- Only public Supabase Storage URLs go through Next's image optimiser. `next.config.ts` allows only that host and keeps the number of sizes small, because Vercel bills per transformation.
- Public pages show only approved photos (`getListingPhotoUrl` falls back to a placeholder).

Admins can still upload straight onto a listing from a business's Photos tab (`components/dashboard/FileUpload.tsx`, which shrinks big files with `compressImageIfNeeded`).

## Admin outreach

`/admin/needs-attention` gathers what needs a nudge, from `GET /admin/needs-attention` and, for signup problems, `GET /admin/signup-problems` (which reads Stripe, so it only loads when its tab is opened). The open tab is kept in `?tab=`.

| Tab | Shows | Email it can send |
|---|---|---|
| Incomplete listings | completeness, what's missing, last sign-in, last reminder | "Finish your listing" (`finish_listing`, by business) |
| Never signed in | owners who have never signed in | Sign-in link (`sign_in_link`, by user) |
| Signup problems | Stripe checkouts that didn't end in a paid account, grouped by kind | "Finish signing up" (`finish_signup`, by email), only to people who haven't paid |
| Ready for review | listings owners have submitted | none; links to each business's admin page |

The rules (`components/admin/OutreachPanel.tsx`):
- **Nothing sends without a preview.** Preview calls `POST /admin/emails/preview` and shows how many would get the email, who's skipped and why, and one rendered example.
- **The example's HTML is shown in a sandboxed iframe**, never in the admin page itself: the admin's session token lives in localStorage.
- **Then an explicit confirmation.** Send stays disabled until the admin ticks "I've checked this email", and it sends exactly the request that was previewed, with `confirm: true`. Changing the selection voids the preview.
- **Possible double charges** (`duplicate_active`) are flagged in red with a link to the customer in Stripe, and can't be emailed. Nor can `paid_no_account`: they're already paying, and finishing signup again would start a second subscription. Which kinds can be emailed is one setting, `SIGNUP_PROBLEM_GROUPS` in `lib/admin/signupProblems.ts`.
- Email addresses are masked in toasts (`maskEmail`).

The admin nav shows counts next to "Needs attention" and "Photo review", from the same `GET /admin/needs-attention`. Pages call `notifyAdminCountsChanged()` after reviewing photos or sending, and the badges refresh; there's no polling.

## Email

The website sends no email itself:
- Account and billing emails come from the API (one `sendEmail` module, Resend in production, logged to the console in development).
- Password-reset emails come from Supabase Auth.
- The footer newsletter form posts to `POST /newsletter`.
