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
| `about`, `owner` | `description`, `about_owner` (also autosaved while typing); `owner` also has the owner portrait spot |
| `categories` | `PUT /businesses/:slug/categories` (1–3, plus the one shown on the card) |
| `contact` | phone, email, `show_phone`, `show_email`, the private contact |
| `hours` | `show_hours`, and the week through the shared `HoursEditor` when shown |
| `links` | website, Instagram, Facebook, Yelp |
| `keywords` | services, added and removed one at a time |
| `timeline` | Premium only; skipped for Basic. Each milestone has its photo spot |
| `discount` | keep the welcome offer or write one (`DiscountFields`, shared with `/dashboard/discounts`) |
| `photos` | every photo spot and the gallery: the same board as `/dashboard/photos` |
| `review` | the checklist, then `POST /businesses/:slug/submit` |

- `business` (name, how customers find you, address) sits outside the numbered steps: it's asked at signup and linked from the checklist.
- Each step is a small component that reads the listing from `useWizard()` and sends **only its own fields** in a partial `PUT /businesses/:slug` when the owner presses Continue (tested in `steps.test.tsx`). Then the listing is re-read, so the checklist and later steps see the change.
- Step order, which completeness item each step fixes and "Continue setup" (`nextUnfinishedStep`) are in `lib/listing/steps.ts`. The checklist itself comes from the API's `completeness`.
- Photo spots (see Photos) save on their own: an upload goes to review and a move happens straight away, whatever Continue does. The steps with spots share one photo list through `withPhotoSpots` in `ListingWizard.tsx`.
- `/dashboard/profile` and `/dashboard/services` redirect into the wizard. There is one editor per field: categories, keywords, hours and discounts each have one component, used everywhere that field is edited.

## Words owners and visitors see

From the weekend plan (§10.3 and §10.3a):
- Never name a person: "our team" or "the Check Local First team". Never promise a time.
- Photos waiting for review are **"In review"**; the others are "Approved" and "Not approved" (with "We've emailed you the details."). Reviewer notes are emailed, never shown on the page.
- Where a listing has no approved photo, `components/listing/ListingPhotoPlaceholder` shows **"Photo in review"** when `has_photos_in_review` is true and "Photos coming soon" otherwise. Cards, search results and the listing page all use it.
- The owner sees more on their own listing: `components/listing/OwnerPhotoPrompt` invites them to upload ("Upload photos", to `/dashboard/photos#spot-main`) or says "Your photo is in review". On the public page it checks ownership in the browser after the page loads (one `GET /businesses/me` for a signed-in person, whatever the account type, matched on the slug), so the page stays cached and the same for everyone; `/dashboard/me` shows it in the empty hero.

## Photos

Owners' photos go through a private review queue (API migration 042). Nothing an owner uploads is public until an admin approves it.

```
Owner, /dashboard/photos (or the wizard)
  pick or drop a photo into a spot, or the gallery ─► checked and prepared in the browser
     ─► POST /businesses/:slug/photos (+ placement, timeline_slot) ─► private bucket, status "pending"
API emails the admin a "photos waiting" note linking to /admin/photos (no approve buttons in email)
Admin, /admin/photos (or a business's Photos tab)
  approve into a spot (the owner's choice is pre-selected), or decline with a note
     ─► one POST /admin/photos/review per batch ─► the API emails each owner once
Owner sees: In review · Approved (in its spot) · Not approved ("We've emailed you the details.")
  and moves approved photos between spots ─► PATCH /businesses/:slug/photos/:id, straight away
```

**Photo spots** (PLAN §13). A listing has a place for each kind of photo, and owners choose what goes where:

| Spot | Holds | Database (`photo_type`) |
|---|---|---|
| Main photo | one: the card in search, the top of the listing | `listing` |
| Owner portrait | one, shown with "Meet the owner" | `owner` |
| Milestone 1–3 photo | one each, Premium only | `timeline` + `timeline_slot` |
| Gallery | any number; a plain upload goes here | `gallery` |

- `components/photos/PhotoSpot.tsx` is one spot: its name and one line about it, the approved photo (Move, Replace photo, Delete) or a place to add one, and the newest photo sent for it while it's in review (or why it wasn't approved). `PhotoSpotsBoard` is every spot, then the gallery, then other photos in review and not approved; it's the photos page and the wizard's photos step. The wizard's "Meet the owner" and timeline steps show single spots.
- They all read `PhotoSpotsProvider`, which loads the owner's photos once and does uploads, moves and deletes. Which photo shows where is `arrangePhotos` in `lib/photos/spots.ts` (pure and tested): each photo shows exactly once.
- Approved photos move at once, with no new review. Putting a photo in a filled spot moves the photo that was there to the gallery; the database does that (API migration 052) and the page mirrors it (`applyMove`). Photos in review or not approved can't be moved.
- Dragging an approved photo onto a spot (or the gallery) is a shortcut. Every move is also a button: "Move" on each approved photo lists where it can go, and an empty spot offers "Use an approved photo". After a move, focus goes to where the photo went, and a status region says what happened.
- `/dashboard/photos#spot-main` (and `#spot-portrait`, `#spot-timeline-2`…) opens the page at that spot.
- An admin who owns a business is its reviewer too: the API approves their uploads at once, and the page says "added to your listing" instead of "in review".

**In the browser, before upload** (`preparePhotoForUpload` in `lib/compressImage.ts`):
- The file input accepts JPEG, PNG and WebP only. Leaving HEIC out makes iPhones hand over a JPEG copy.
- A HEIC file that arrives anyway (say, dragged in from a Mac) is converted to JPEG when the browser can decode it (`createImageBitmap`; Safari can). Otherwise the owner is asked to upload from their phone or save it as JPEG.
- Long side under 600 px: refused. Under 1200 px: a warning, but it can still be sent. Over 2400 px: scaled down.
- Photos are sent one at a time, each with its own progress bar and error (`useUploadQueue` in `lib/photos/`), so one bad file never hides what happened to the others.
- At most 20 photos can be in review per business. The API enforces it; the page says so before sending.

**One vocabulary** (`lib/photos/model.ts`), used by the owner page, admin and the dashboard summary:
- Statuses: "In review", "Approved", "Not approved" (`PHOTO_STATUS_LABELS`, `photoStatusLabel`, `describePhotoCounts`).
- Spots: "Main photo", "Owner portrait", "Milestone N photo", "Gallery" (`spotLabel`, `spotHelp`, `moveLabel`), with the database columns in the table above.
- The reviewer's note goes to the owner by email only, never onto the owner's page. `OwnerPhoto` has no note field on purpose.
- Copy owners or visitors read never names a person and never promises a time (PLAN §10.3a).

**Admin review** (`components/admin/PhotoReviewQueue.tsx`, used by `/admin/photos` for every business and by `/admin/businesses/[id]/photos` for one):
- Decisions collect in the browser. Nothing is saved or emailed until "Submit N decisions", which sends them all in one request, so each owner gets one email.
- A decline needs a note, checked in the browser and by the API. Buttons for common reasons fill the note in.
- Afterwards it says what was saved and which owners were emailed. A decision the API didn't save stays on screen with the reason.
- Each card says which spot the owner asked for, and approving starts on that spot (`PhotoReviewCard`, so it works on any page that renders the card). Milestones are offered for Premium businesses. The reviewer can choose another spot.
- Two photos of one business both set for one spot (main photo, portrait or a milestone) get a warning, because only one can hold it.

**Showing photos** (`components/photos/PhotoThumb.tsx`):
- Photos in review or declined live in a private bucket and are shown through signed URLs that expire after an hour. They're shown with a plain `<img>`: optimising them would only add billed transformations.
- Only public Supabase Storage URLs go through Next's image optimiser. `next.config.ts` allows only that host and keeps the number of sizes small, because Vercel bills per transformation.
- Public pages show only approved photos. With none approved, the shared `ListingPhotoPlaceholder` says "Photo in review" when `has_photos_in_review` is true, otherwise "Photos coming soon". The listing page skips the photo request entirely when the API says `has_approved_photos: false`.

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

## Public listing page

`/businesses/[slug]` shows only what the owner chose to show (`lib/listing/publicDetails`): no Call button when the phone is hidden, no hours button when hours are hidden, and no street address or map for online-only businesses or hidden addresses. An unknown slug is a real HTTP 404, which needs no `loading.tsx` (or other Suspense boundary) above the page: once streaming has started, Next can only send 200.

## Email

The website sends no email itself:
- Account and billing emails come from the API (one `sendEmail` module, Resend in production, logged to the console in development).
- Password-reset emails come from the API too (`POST /auth/password/forgot`).
- The footer newsletter form posts to `POST /newsletter`.
