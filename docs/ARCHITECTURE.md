# Architecture

How the website works, for someone picking it up cold. The API repo (`checklocalfirst/checklocalfirst`) has the matching document for the server side.

```
 Browser ──► Vercel (this Next.js app) ──► CLF API (Express on Render) ──► Supabase (Postgres, Auth, Storage)
    │                                            │                    └──► Stripe
    └──────── Stripe.js (card form) ─────────────┘ (webhooks)
```

The website never talks to the database. Everything goes through the API, except the card form (Stripe.js directly). Its only secret is `SSR_API_KEY` (below), which stays on its server.

## Request flow

**Public pages** (`/`, `/businesses/[slug]`, `/search`, `/sitemap.xml`) are server components. They call the API from Vercel's servers through `lib/api.ts` and send finished HTML.
- The home page is static and revalidates every 60 seconds. If the API is down it renders without listings rather than failing.
- Listing pages (`/businesses/[slug]`) are cached too (ISR): each is rendered on its first visit, then served from Vercel's cache and rebuilt in the background at most once a minute, or straight away when its owner or an admin changes it on the site ([Fresh listings after a change](#performance)). Search renders on each request. Plain `/search` is a start page (search box, categories, the six newest businesses); the full list, 20 at a time, is `/search?all=1`.
- Category pages (`/categories/[slug]`, words in `lib/search/categoryPages.ts`) are cached the same way. `/search?category=x` with no words or location redirects there (`next.config.ts`). A category with fewer than three businesses asks search engines not to list it and is left out of the sitemap.
- Lists come with each card's photo and categories already attached (`primary_photo`, `categories`), so a page makes one or two API requests, not two per card. See [Performance](#performance).
- Optional extras (photos, categories, discounts) use `.catch(() => [])`, so one slow call can't take a page down.
- **The server's API key.** Every visitor's server-rendered page reaches the API from Vercel's few addresses, so they would share the API's per-address rate limit (300 requests per 15 minutes). When `SSR_API_KEY` is set (the same value on the API), `apiFetch` adds `x-clf-ssr-key: <key>` to requests made in server components, ISR and route handlers, and the API lets them skip that limit. `lib/api.ts` gets the header from `#server-api-headers` (package.json `"imports"`): for React Server Components that is `lib/server/apiHeaders.ts`, which imports `server-only` and reads the key; everywhere else (the browser, client components rendered on the server, tests) it is `lib/server/noApiHeaders.ts`, which returns nothing. So the key is never in browser JavaScript and never sent from a browser; `lib/server/apiHeaders.test.ts` pins this.

**Dashboards** (`/account`, `/dashboard`, `/admin`) are client components behind `RequireAuth`. They fetch in the browser with the signed-in person's token, usually with `useApiResource` (loading/error/refetch) from `lib/useApiResource.ts`.
- It follows who is signed in, not the token: a session refresh (hourly, or from another tab) changes the token and must not refetch, or every dashboard would flash a spinner and lose what the person was doing.
- `loading` is also true during a refetch while `data` still holds the last answer. Show a full-page spinner only for `loading && !data`, as `BusinessProvider` and `AdminBusinessProvider` do, so uploads, unsaved text and dialogs survive a refetch.

**Page edges.** On a computer, the header, footer, listing pages and every public section share one left and right edge: the `page-x` utility in `app/globals.css` (64px, and nothing wider than 1920px). Build new sections with `Section` (`components/membership/sections.tsx`) or `lg:page-x`; don't add a `max-w` wrapper of your own. Reading and form pages (terms, privacy, who belongs, sign-up, log-in) stay narrow on purpose.

**The public pages' look.** One font, IBM Plex Sans (`font-display` and `font-body`), set in `app/layout.tsx`. `font-mono` is a typewriter accent for a short label, and `ScriptLine` the script font for one short line (it draws a clearer colon, because the font's own reads as a period; wrap any other script text in `ScriptText`); neither is for headings or paragraphs. Many shoppers are older, so no text is under 16px: body 19px on phones and 20 to 22px on a computer, page titles `PAGE_TITLE_CLASS` (`lib/pageTitle.ts`) on every page, section headings 28/40px, buttons 18px. Headings are Title Case, never all capitals, and buttons are pills. Every page is one warm cream (`bg-cream-warm`); only `bg-forest` and `bg-terracotta-ink` bands break it up. Build pages from `components/membership/sections.tsx` (`PageTop`, `Section`, `SectionHeading`), and log-in style forms from `components/AuthPage.tsx`.

**The admin area's look.** `/admin` is a workspace, so it uses bigger text and sentence case. Pages there are written with the usual classes; `app/admin/admin.css` is the one place that maps them (inside `.admin-look`), so components shared with the owners' dashboard suit both. The menu, its groups and which link is current are in `components/dashboard/AdminShell.tsx`.

**Sign-up's look.** Sign-up, log-in, password and booking pages and the listing wizard (`/dashboard/listing/*`) use larger text and roomier fields, mapped in `components/listing/signup-look.css` (inside `.signup-look`, set on each page's `<main>`).

**`lib/api.ts` (`apiFetch`)** is the only way to call the API:
- It adds `Content-Type` and `Authorization: Bearer <token>`.
- It unwraps `{ success, data }`.
- It turns every failure into an `ApiError`, described below.
- For file uploads it can report progress (`onUploadProgress`). fetch() can't, so those requests go through XMLHttpRequest and come back as a normal `Response`; errors, the envelope and the session refresh work the same.
- `apiFetchFile` is the same call for a file: it returns the bytes as a `Blob` (team Files), with the same errors and session refresh.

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
| `ErrorSummary` (`components/ErrorSummary.tsx`) | The red box at the top of the form, with links to each field. It is announced to screen readers. A line that repeats the heading is left out, and a field that isn't on the page gets no link. |
| `FormField` (`components/FormField.tsx`) | Label, input and message, with `aria-invalid` and `aria-describedby`. It can clean a value on blur (`normalize`). |

The rule that fixed the "nothing happens when I press submit" bug: **an error is never dropped.** If a message names a field the form doesn't show, or names no field at all, it still appears in the summary.

Validation in the browser goes through the same path: `throw ApiError.validation({ phone: "…" })`.

`lib/normalize.ts` mirrors the API's input rules (phone, email, state, ZIP, website, Instagram/Facebook, blank-to-null). Forms use it twice:
- on blur, to show the cleaned value, e.g. `(775) 555-0142`
- before sending, to send what the API stores, e.g. `7755550142`

The API stays the authority; both sides test against the same case table (`lib/normalize.cases.ts`).

`useFormDraft` keeps a long form's values in `sessionStorage` (this tab only, never passwords). Business signup uses it until the account exists.

## Auth and sessions

- `POST /auth/login` returns an access token (about 1 hour) plus, from the current API, a `refresh_token`, `expires_at` and `expires_in`.
- `lib/session.ts` stores that session in `localStorage["clf_session"]` and tells listeners when it changes.
- `lib/auth.tsx` (`AuthProvider`, `useAuth`, `useToken`) exposes the session to React and follows changes from other tabs.
- Before sending, `apiFetch` renews a session that has expired or expires within 30 seconds, so an hourly renewal doesn't show up as a 401 in the console.
  - It goes by the device's own clock: when a session arrives, `lib/session.ts` stores `localExpiresAt` (arrival time plus `expires_in`). `expires_at` is the server's clock, and a device clock an hour fast made every new token look expired, so each renewal set off the next.
  - A session that arrived in the last minute is never renewed early, whatever the clocks say.
  - If the API refuses that renewal (400/401: the refresh token is dead), the session ends at once and the request isn't sent. If the API can't be reached, the request goes with the current token, and the 401 path below is the fallback.
- When a signed-in request still gets a **401** (an old session with no expiry, a revoked token), `apiFetch` calls `POST /auth/refresh` once and retries. Requests that renew or fail together share one refresh.
- If the refresh fails, the session is cleared as "expired", and `AuthProvider` sends the person to `/login?expired=1&next=<where they were>`.
- `next=` only ever accepts a path on this site (`lib/safeRedirect.ts`), so login can't be used to bounce people to another site. It checks the path after the URL parser has tidied it, too: `/.//evil.example` becomes `//evil.example`. `loginHref()` builds every `/login?expired=1&next=…` link (`AuthProvider` and `RequireAuth`).

Route protection is client-side (`components/RequireAuth.tsx`), because the session lives in the browser, not in a cookie. **That is a convenience, not security.** The API checks the token and ownership on every request, and Supabase row-level security backs it up.

Storing tokens in `localStorage` means any injected script could read them. So:
- keep dependencies patched;
- never use `dangerouslySetInnerHTML` with user content;
- don't add third-party scripts casually.

Every response carries a few security headers (`lib/securityHeaders.ts`, sent by `next.config.ts`): `nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, no framing by other sites (`X-Frame-Options: DENY` and CSP `frame-ancestors 'none'`), and a `Permissions-Policy` that turns off device features the site doesn't use. There's no full Content-Security-Policy yet: Stripe.js and Next's inline scripts need careful allow-listing first.

## Signup and billing

- **Bot check** (`lib/botCheck.ts`, `components/BotTrap.tsx`): member and business sign-up fetch a signed token when the form opens and send it back, plus a hidden box only scripts fill in. People see nothing. The API refuses the rest with `BOT_CHECK_FAILED`. This must be live before the API that requires it.
- **Members:** `/signup` → `POST /auth/signup/user` → `/login?registered=1`. The form (`app/signup/_member/`) checks every field at once with the API's own messages (`checkMemberSignup`), and `EMAIL_TAKEN` shows "Log in instead" and "reset your password" under the Email field. `?next=` (e.g. from a listing's Save button) survives every link away: "Log in" (`loginHref`), the Business account toggle (`businessSignupHref`) and, from the business signup, back again ("Make a free shopper account", `memberSignupHref`) and its own "Log in", login's "Sign up" (`memberSignupHref`), and the redirect after signing up.
- **A member's Premium** (`/account/membership`, `lib/premium.ts`): Stripe is the source of truth, read through `POST /stripe/premium-user/sync` when the page opens and whenever its tab gets focus.
  - The card form says what is charged today ("$10/month, billed today.") and has Back. Starting checkout again (another tab, or after Back) gets the same open checkout from the API, so only one payment can go through.
  - After paying: "Payment received. Activating your membership…", polling sync every 1.5 s until Premium is on (`usePremiumMembership`), never the offer again meanwhile. "Already Premium" (`ALREADY_ACTIVE`) shows the membership.
  - Cancel and keep work like the owner billing page: "Cancel your membership?" sets it to end with the paid period, a pending end shows after a reload with "Keep my membership", and dates are `formatBillingDate` (Pacific time, like the emails).
- **Businesses** sign up at `/signup?type=business` (code in `app/signup/_business/`), build their listing, then pick a plan. One count runs through it, "1 of 8" to "8 of 8": account, business, then links, about, categories, photos (`/dashboard/listing`), then plan and card back at `/signup?type=business`, then submit (`/dashboard/listing/review`).
  1. **Account**: name, email, mobile phone and password. Checked in the browser; nothing is sent yet. Shoppers have a link to `/signup`.
  2. **Business**: name, how customers find them (`components/listing/LocationFields`; `brief`: only a storefront is asked for a street and ZIP), then `POST /auth/signup/business`. That creates the login, the user and a draft business with `billing_status: "awaiting_payment"` and returns a session, which is stored, so the owner is now signed in. `EMAIL_TAKEN` sends them back to Account with "Log in instead" and "reset your password" links (never with the email in the URL), with the email field marked; `BUSINESS_EMAIL_TAKEN` (another listing shows that email publicly, and has no login) and `PHONE_TAKEN` send them back with the API's message on that field (the business step has neither field). A reload before the account exists restores the details from this tab's draft, never the password, and the account step asks for it again. Then on to `/dashboard/listing/links`.
  3. **Plan**: Premium (first, and picked to start with) or Basic, every perk listed, and an optional promo code → `POST /billing/business/checkout`, which checks the code (`INVALID_COUPON` shows under the field) and returns `client_secret`, `intent_type`, `amount_due_cents` and `discount`. The plan and code are kept in this tab's drafts (`PLAN_DRAFT_KEY`) with the business they were chosen for, so a reload of the plan or payment step brings them back; they are cleared once the business is paid.
  4. **Payment**: shows the discount and "Due today", then `StripeCheckout` confirms a PaymentIntent, or a SetupIntent when nothing is due today (e.g. `PILOTBUSINESS`). Then `POST /billing/business/sync`, retried briefly, so the dashboard doesn't wait for the webhook.
  5. Paid: straight to submitting when the listing has what it needs; otherwise "Your plan is set", with "Build your listing" (they paid first, e.g. from an email).
- The order of steps and where a visit resumes are plain functions in `app/signup/_business/flow.ts` (tested in `flow.test.ts`). A reload before the account exists keeps what was typed (not the password). After it exists, a reload or a later sign-in resumes at Plan until the business has paid; a paid owner goes to `/dashboard`.
- If Stripe.js can't load (usually an ad blocker), `StripeCheckout` says so and offers a retry, instead of leaving a dead button.
- **The conditions.** `lib/conditions.ts` holds "Who Belongs on Check Local First" (the public page `/who-belongs`) and the words owners agree to. The business step needs the box checked and sends `conditions_version`; owners from before that get `ConditionsCard` on the dashboard home while `conditions_confirmed_at` is null (missing means the API couldn't say, so nothing shows). The admin business page shows the date. Change `CONDITIONS_VERSION` when the words change.
- Before a listing is live, the dashboard home shows one next step (`nextAction` in `lib/listing/steps.ts`), including "Pick your plan" for `awaiting_payment`. Paid Premium owners also see a link to their timeline. An owner who reopens the signup page before the listing is built goes to its next part (`buildFirst`), never to the plan.
- The dashboard home shows a banner while billing needs attention: "Finish payment" for `awaiting_payment` (back to the Plan step) and "Update card" for `past_due`, which opens the card form on `/dashboard/billing?update=card` (the "payment didn't go through" email links there too).
- **Update card** (`components/billing/PaymentMethodSection.tsx`, `UpdateCard.tsx`), first on `/dashboard/billing`: `POST /billing/business/payment-method/setup` gives a SetupIntent, `StripeCheckout` confirms it in setup mode, then `POST /billing/business/payment-method` makes it the plan's card and pays an unpaid invoice with it. Past due shows it in red; a declined payment offers "Try another card"; a failed save retries with the same card. Complimentary and ended plans don't show it; `awaiting_payment` links to finishing signup instead.

## Password reset

- `/forgot-password` → `POST /auth/password/forgot`. The answer is the same whether or not the email has an account.
- The email has a link (`/reset-password?token_hash=…`) and a code. `/reset-password` with a token asks only for the new password; without one it asks for the email, the code and the new password.
- **Nothing is verified until the person presses the button** (`POST /auth/password/reset`). Email security scanners open links to check them, so a link verified on page load could be used up before its owner sees it. A test guards this.
- The API answers with a session, so the person is signed in and goes straight to their home. `TOKEN_INVALID` offers a new link.
- After 5 wrong codes for one email the API answers `429` with its message on the code field; `parseApiError` keeps a 429's own message when it names a field (a plain 429 gets the generic "slow down"). The form then offers a new link too.
- "Send me a new link and code" hands the typed email to `/forgot-password` through this tab's sessionStorage drafts (`rememberEmailForNewLink()` in `app/reset-password/password.ts`), never the URL.
- The new password is checked in the browser first with `lib/password.ts` (8+ characters, at most 72 bytes; the API's rule), because the API uses up the link or code before it saves the password.
- Links from emails the old site sent arrive as `/reset-password#access_token=…&type=recovery` (or `#error_code=…` once expired). `OldEmailLinkGate` says "This link is from an older email", offers a new one (with the email from the old token filled in), and removes the token from the address bar.

## Building a listing

The listing wizard lives at `/dashboard/listing/<step>` (`components/listing/`):

| Step | Saves |
|---|---|
| `about`, `owner` | `description`, `about_owner` (also autosaved while typing); `owner` also has the owner portrait spot. A blank `about` is three short questions (`AboutQuestions`), joined into the description |
| `categories` | `PUT /businesses/:slug/categories` (1–3, plus the one shown on the card) |
| `contact` | phone, email, `show_phone`, `show_email`, the private contact |
| `hours` | `show_hours`, and the week through the shared `HoursEditor` when shown |
| `links` | website, Instagram, Facebook; Yelp once submitted, or if there is one |
| `keywords` | services, added and removed one at a time |
| `timeline` | Premium only; skipped for Basic. Each milestone has its photo spot |
| `discount` | keep the welcome offer or write one (`DiscountFields`, shared with `/dashboard/discounts`) |
| `photos` | every photo spot and the gallery: the same board as `/dashboard/photos` |
| `review` | only what's missing (and the plan, if it isn't picked), then `POST /businesses/:slug/submit` |

- `links`, `about`, `categories`, `photos` and `review` are the numbered flow for a new listing. While the listing is being built, `about` also asks for Meet the owner, `categories` for the member discount, and signup's business step for the hours (`QuickHours`, `lib/listing/quickHours.ts`). Market sellers also pick their markets there (`MarketPicker`, `lib/listing/markets.ts`), saved as "Find us at" places (API 061). Our team can't put a listing up without those, so `neededItems` in `lib/listing/steps.ts` asks for a missing story or hours before submitting, even though the API calls them optional. The other steps are for editing one part later. `business` and `contact` are filled in from signup; the review step says which contact details shoppers will see.
- Each step is a small component that reads the listing from `useWizard()` and sends **only its own fields** in a partial `PUT /businesses/:slug` when the owner presses Continue (tested in `steps.test.tsx`). Then the listing is re-read, so the checklist and later steps see the change.
- Step order, which completeness item each step fixes and "Continue setup" (`nextUnfinishedStep`) are in `lib/listing/steps.ts`. The checklist itself comes from the API's `completeness`.
- Photo spots (see Photos) save on their own: an upload goes to review and a move happens straight away, whatever Continue does. The steps with spots share one photo list through `withPhotoSpots` in `ListingWizard.tsx`.
- `/dashboard/profile` and `/dashboard/services` redirect into the wizard. There is one editor per field: categories, keywords, hours and discounts each have one component, used everywhere that field is edited.

## Words owners and visitors see

From the weekend plan (§10.3 and §10.3a):
- Never name a person: "our team" or "the Check Local First team". Never promise a time.
- Photos waiting for review are **"In review"**; the others are "Approved" and "Not approved" (with "We've emailed you the details."). Reviewer notes are emailed, never shown on the page.
- Where a listing has no approved photo, `components/listing/ListingPhotoPlaceholder` shows **"Photo in review"** when `has_photos_in_review` is true and "Photos coming soon" otherwise. Cards, search results and the listing page all use it.
- The owner sees more on their own listing: `components/listing/OwnerPhotoPrompt` invites them to upload ("Upload photos", to `/dashboard/photos#spot-main`) or says "Your photo is in review". On the public page it checks ownership in the browser after the page loads (one `GET /businesses/me`, only for someone who can use the business dashboard: `canUseBusinessDashboard` in `lib/accountAreas.ts`, so a business account or an admin who owns a business; matched on the slug), so the page stays cached and the same for everyone; `/dashboard/me` shows it in the empty hero.

## Photos

Owners' photos go through a private review queue (API migration 042). Nothing an owner uploads is public until an admin approves it.

```
Owner, /dashboard/photos (or the wizard)
  pick or drop a photo into a spot, or the gallery ─► checked and prepared in the browser
     ─► POST /businesses/:slug/photos (+ placement, timeline_slot) ─► private bucket, status "pending"
API emails the admin a "photos waiting" note linking to /admin/reviews?type=photos (no approve buttons in email)
Admin, /admin/reviews (or a business's Photos tab)
  approve into a spot (the owner's choice is pre-selected), or decline with a note
     ─► one POST /admin/reviews per batch (POST /admin/photos/review on the Photos tab)
     ─► the API emails each owner once
Owner sees: In review · Approved (in its spot) · Not approved ("We've emailed you the details.")
  and moves approved photos between spots ─► PATCH /businesses/:slug/photos/:id, straight away
```

**Photo spots** (PLAN §13). A listing has a place for each kind of photo, and owners choose what goes where:

| Spot | Holds | Database (`photo_type`) |
|---|---|---|
| Main photo | one: the card in search, the top of the listing | `listing` |
| Owner portrait | one, shown with "Meet the owner" | `owner` |
| Logo | one, optional: small and round beside the business name. Never stands in for the main photo; a replaced one is taken down, not moved to the gallery (API 074) | `logo` |
| Milestone 1–3 photo | one each, Premium only | `timeline` + `timeline_slot` |
| Gallery | any number; a plain upload goes here | `gallery` |

- **The listing is the upload page** (Tessa, Dec 2026). `components/listing/edit/EditableListing.tsx` draws the public page's own `ListingSections` with `slots`: a "Drag logo here, or browse" box exactly where each missing photo goes, and the same box on top of each photo that's there (a new photo, or adjust, move, hide, delete). Empty places show a faded example photo from The Nest (`examplePhotos.ts`, `public/listing-examples/`). It knows nothing about saving: `PhotoEditing` (`photoEditing.ts`) says what's in each place and what can be done, from `OwnerListingEditor` (dashboard and the wizard's photos step; a photo is sent for review as soon as it's dropped, and one with a warning asks first) and `AdminListingEditor` (goes live at once).
- **`ListingFrame`** draws the listing through a portal into a blank `<iframe>` 1280 or 390 px wide, scaled to fit, because the page's styles follow the window's width. `fit="page"` shows it whole, for editing; the default is a small window, used by `ListingPhotoPreview` in the wizard's "Meet the owner" and timeline steps (`OwnerDraftPreview`, `withDrafts`).
- **Logo framing.** A logo isn't cropped, so its `focal_x/focal_y/focal_zoom` mean something else: the point (percent of its square) that goes in the middle of the circle, and its size. Nothing saved means the website centers it itself, evening out blank space in the file (`centerOfLogo` in `lib/photos/logoShape.ts`). "Adjust" opens `LogoFramer` instead of `PhotoFramer`; save with `logoColumns`, not `focalColumns`.
- People see "location", never "spot"; the code still says spot. `allSpots` and `singleSpotsFor` run from the top of the listing down, logo first.
- `components/photos/PhotoGuide.tsx` is the photo guide above the spots, on `/dashboard/photos` and in the wizard. Tessa approved its wording.
- `components/photos/PhotoSpot.tsx` is one spot: its name and one line about it, the approved photo (Move, Replace photo, Delete) or a place to add one, and the newest photo sent for it while it's in review (or why it wasn't approved). The wizard's "Meet the owner" and timeline steps show single spots.
- They all read `PhotoSpotsProvider`, which loads the owner's photos once and does uploads, moves and deletes. Which photo shows where is `arrangePhotos` in `lib/photos/spots.ts` (pure and tested): each photo shows exactly once.
- Approved photos move at once, with no new review. Putting a photo in a filled spot moves the photo that was there to the gallery; the database does that (API migration 052) and the page mirrors it (`applyMove`). Photos in review or not approved can't be moved.
- Dragging an approved photo onto a spot (or the gallery) is a shortcut. Every move is also a button: "Move" on each approved photo lists where it can go, and an empty spot offers "Use an approved photo". After a move, focus goes to where the photo went, and a status region says what happened.
- `/dashboard/photos#spot-main` (and `#spot-portrait`, `#spot-timeline-2`…) opens the page at that spot.
- An admin who owns a business is its reviewer too: the API approves their uploads at once, so for them (an admin who passes `canUseBusinessDashboard`) the button says "Add photo" instead of "Send 1 photo for review", the in-review limit doesn't apply, and the page says "added to your listing" instead of "in review".

**In the browser, before upload** (`preparePhotoForUpload` in `lib/compressImage.ts`):
- The file input accepts JPEG, PNG and WebP only. Leaving HEIC out makes iPhones hand over a JPEG copy.
- A HEIC file that arrives anyway (say, dragged in from a Mac) is converted to JPEG when the browser can decode it (`createImageBitmap`; Safari can). Otherwise the owner is asked to upload from their phone or save it as JPEG.
- Long side under 600 px: refused (200 px for a logo, `LOGO_SIZE_RULES`). Under 1200 px: a warning, but it can still be sent. Over 2400 px: scaled down.
- It also measures the photo and makes two small extras, sent with it (`PhotoDetails`, `appendPhotoDetails` in `lib/photos/photoForm.ts`; API migration 051): its `width` and `height`, a 480 px JPEG thumbnail (`<name>_thumb.jpg`, used for every preview in the dashboards and emails), and a 12 px blur (`blur_data_url`, shown while the real photo loads). If the browser can't make one of them, the photo goes without it. The queue's own previews use the thumbnail too.
- Photos are sent one at a time, each with its own progress bar and error (`useUploadQueue` in `lib/photos/`), so one bad file never hides what happened to the others.
- At most 20 photos can be in review per business. The API enforces it; the page says so before sending.

**One vocabulary** (`lib/photos/model.ts`), used by the owner page, admin and the dashboard summary:
- Statuses: "In review", "Approved", "Not approved" (`PHOTO_STATUS_LABELS`, `photoStatusLabel`, `describePhotoCounts`).
- Spots: "Main photo", "Owner portrait", "Milestone N photo", "Gallery" (`spotLabel`, `spotHelp`, `moveLabel`), with the database columns in the table above.
- The reviewer's note goes to the owner by email only, never onto the owner's page. `OwnerPhoto` has no note field on purpose.
- Copy owners or visitors read never names a person and never promises a time (PLAN §10.3a).

**Admin review**: every business's photos are reviewed on the Reviews page (below), built from the same `PhotoReviewCard`; a business's own Photos tab (`/admin/businesses/[id]/photos`) uses `components/admin/PhotoReviewQueue.tsx`:
- Decisions collect in the browser. Nothing is saved or emailed until "Submit N decisions", which sends them all in one request, so each owner gets one email.
- A decline needs a note, checked in the browser and by the API. Buttons for common reasons fill the note in.
- Afterwards it says what was saved and which owners were emailed. A decision the API didn't save stays on screen with the reason.
- Each card says which spot the owner asked for, and approving starts on that spot (`PhotoReviewCard`, so it works on any page that renders the card). Milestones are offered for Premium businesses. The reviewer can choose another spot.
- Two photos of one business both set for one spot (main photo, portrait or a milestone) get a warning, because only one can hold it.

**Showing photos in dashboards** (`components/photos/PhotoThumb.tsx`):
- Owner and admin screens show `preview_url`: the 480 px thumbnail when the photo has one, else the photo. Thumbnails are already small, so they're shown with a plain `<img>`, no optimiser. "Open full size" in the review queue uses `full_url`.
- Photos in review or declined live in a private bucket and are shown through signed URLs that expire after an hour. They're shown with a plain `<img>`: optimising them would only add billed transformations.
- Only public photos in our own Supabase project (not thumbnails) go through Next's image optimiser. `next.config.ts` allows exactly the host in `NEXT_PUBLIC_SUPABASE_URL`, public Storage paths and no query string (`lib/photos/storageUrls.ts`), so nobody can bill transformations to us with their own photos, and it keeps the number of sizes small, because Vercel bills per transformation.
- Photo URLs come from the database, and older rows may be on other hosts. Every component that shows a business photo passes `unoptimized={skipsImageOptimiser(url)}` (`StoredPhoto` does it for you), so such a photo is shown as it is instead of as a broken image. Do the same in any new component that shows a photo URL from the API.
- Public pages show only approved photos. With none approved, the shared `ListingPhotoPlaceholder` says "Photo in review" when `has_photos_in_review` is true, otherwise "Photos coming soon". The listing page skips the photo request entirely when the API says `has_approved_photos: false`.

Admins can still upload straight onto a listing from a business's Photos tab (`AdminListingEditor`). The page shrinks big files with `compressImageIfNeeded`, then measures the file with `describePhoto` and sends the same size, thumbnail and blur.

## Listing text review

Owners own the facts; our team owns the words (PLAN §11). Once a listing has been live (`text_review_required` on `GET /businesses/me`), a change to its name, About, Meet the owner or timeline text waits for review, and the listing keeps its live text until then. Facts (phone, hours, links…) still go live on save. Before a listing is first approved its words are saved as written and reviewed with the listing.

- **Owner** (`lib/listing/textReview.ts`, `components/listing/TextReviewNotice.tsx`, `components/listing/steps/useTextReview.ts`): the wizard's Business, About, Meet the owner and Timeline steps start the box from the edit in review and show **"In review"** with **Withdraw my edit** (the box goes back to the live text). Typing the live text back withdraws the edit instead of saving it. An edit our team didn't publish shows **"Not published"** with the team's note, and the box shows the live text. Copy never names a person or promises a time.
- **Admin, a business's page** (`/admin/businesses/[id]`, `components/admin/business/ReviewedFieldHistory.tsx`, `lib/admin/textHistory.ts`): under each reviewed field, "An owner edit for this field is waiting → Review", the **Owner's version** when it differs from what's live, and a short history, newest first ("Published by admin · Dec 6", "Owner's edit, published (polished) · Dec 5", "Owner's edit, not published · Dec 4"). An admin's own change there goes live at once and is recorded as history; it never enters the queue. The same page now also edits the show phone/email/hours switches, how customers find the business and the private contact; the primary category is set on the Categories tab.

## Reviews page

`/admin/reviews` (PLAN §14, `components/admin/reviews/`) is the one place for everything waiting on our team: new listings, owners' photos and suggested text edits. `/admin/photos` and `/admin/edits` redirect to it with `?type=photos` and `?type=text`, keeping any other query parameters.

- `GET /admin/reviews` returns complete lists (`lib/admin/reviews.ts`): one card per business, oldest waiting first, and counts for the filter chips **All / New listings / Photos / Suggested edits**. The chips filter on the page and keep the choice in `?type=`.
- Each card shows, in order: the **new listing** (completeness, Approve, or Needs changes with a required note; sent back, it stays private and the owner submits again), its **photos** (`PhotoReviewCard`, with the spot the owner asked for pre-selected, a Premium milestone included), and **suggested edits** (`TextEditReview.tsx`): the owner's edit as a word diff against the live text (`lib/text/wordDiff.ts`), a box prefilled with the owner's words to polish, a live preview of what publishing changes, and Publish or Dismiss with a required reason. "Live text was changed by an admin after this was suggested" marks an edit whose live text moved under it.
- **Waiting and Ready to send** (`drafts.ts`, `ReadyList.tsx`). A complete decision (Approve into the chosen spot, Publish, or Decline / Dismiss / Needs changes once its note is written and confirmed) leaves its card at once, with a short exit unless reduced motion is on, and joins **Ready to send** at the top: compact, grouped by business, each with **Change** to put it back with its draft. A decline or dismissal without a note never moves; its box says why. The filter chips count only what's still waiting.
- **Rewrite with Claude** (`AskClaude.tsx`, on a suggested edit): sends the text in the box and an optional request to `POST /admin/text-edits/:id/rewrite` and puts the answer in the box, with an undo. It saves nothing. Shown only when the queue says `can_rewrite` (the API has a Claude key).
- **One save**: "Save N decisions and email owners" (in Ready and in the sticky bar) sends every Ready item in one `POST /admin/reviews`, and the API emails each person once. Then: "Saved. X approved, Y not approved. Emailed Z owners.", said honestly when an email failed; anything the API refused goes back to Ready with the reason. API field errors (`photos.0.note`) are matched back to their items.
- Drafts (notes being written) and the Ready list are kept in sessionStorage (`useFormDraft`), so a reload loses nothing, and leaving the page while Ready has items asks first.
- Each text decision carries the `submitted_at` the admin saw, so the API refuses to publish if the owner changed the text since.

## Admin outreach

`/admin/needs-attention` gathers what needs a nudge, from `GET /admin/needs-attention` and, for signup problems, `GET /admin/signup-problems` (which reads Stripe, so it only loads when its tab is opened). The open tab is kept in `?tab=`.

| Tab | Shows | Email it can send |
|---|---|---|
| Incomplete listings | completeness, what's missing, last sign-in, last reminder | "Finish your listing" (`finish_listing`, by business) |
| Never signed in | owners who have never signed in | Sign-in link (`sign_in_link`, by user) |
| Signup problems | Stripe checkouts that didn't end in a paid account, grouped by kind | "Finish signing up" (`finish_signup`, by email), only to people who haven't paid |
| Ready for review | listings owners have submitted | none; approved or sent back on the Reviews page |

The rules (`components/admin/OutreachPanel.tsx`):
- **Nothing sends without a preview.** Preview calls `POST /admin/emails/preview` and shows how many would get the email, who's skipped and why, and one rendered example.
- **The example's HTML is shown in a sandboxed iframe**, never in the admin page itself: the admin's session token lives in localStorage.
- **Then an explicit confirmation.** Send stays disabled until the admin ticks "I've checked this email", and it sends exactly the request that was previewed, with `confirm: true`. Changing the selection voids the preview.
- **Possible double charges** (`duplicate_active`) are flagged in red with a link to the customer in Stripe, and can't be emailed. Nor can `paid_no_account`: they're already paying, and finishing signup again would start a second subscription. Which kinds can be emailed is one setting, `SIGNUP_PROBLEM_GROUPS` in `lib/admin/signupProblems.ts`.
- Email addresses are masked in toasts (`maskEmail`).

The admin nav shows counts next to "Needs attention" and "Reviews" (`reviews_pending`: listings, photos and suggested edits), from the same `GET /admin/needs-attention`. Pages call `notifyAdminCountsChanged()` after reviewing or sending, and the badges refresh; there's no polling.

## Performance

Measured and fixed in PLAN §12 (a phone on a slow connection was waiting 6–20 s for photo pages). The rules that keep it fast:

**Few API requests per page.**
- `GET /businesses`, `/featured`, `/carousel` and search results carry each card's `primary_photo` (`{ url, width, height, blur_data_url }`) and `categories`. Use them; never fetch per card. `withCardExtras()` in `lib/directory.ts` only fills them in against an older API that leaves them out (delete it once the API is deployed everywhere).
- `GET /businesses/:slug` carries the approved `photos`, so a listing page makes three requests (the listing, its discounts, its offerings) in parallel.
- Server-side requests share one rate limit (Vercel's IPs) unless `SSR_API_KEY` is set (see Request flow), so each extra request per card costs every visitor.

**Caching.**
- Public reads in `lib/directory.ts`, `lib/listing/public.ts` and `lib/business-dashboard.ts` pass `PUBLIC_READ` (`lib/publicCache.ts`): Next keeps the answer for 60 seconds. Reads about one business (its listing, photos, offers) pass `publicBusinessRead(slug)` instead, which also tags them `business:<slug>` so they can be expired on demand. The API also sends `Cache-Control: s-maxage=60`.
- `/`, `/businesses/[slug]` and `/categories/[slug]` export `revalidate = 60`; the listing and category pages' `generateStaticParams` returns `[]`, so each listing is built on its first visit, not at deploy. On its own, a change would show within about a minute (two at most, with the API's cache); changes made on the site show at once (below).
- Because a cached page doesn't run per visit, the listing page counts its view from the browser (`_components/TrackPageView.tsx`), not with `after()` on the server. That also means each view counts against the visitor's own rate limit, and bots that don't run JavaScript aren't counted.

**Fresh listings after a change (on-demand revalidation).** So "View public listing", and the email that says a change is now on the listing, show the change:
- After a successful write that changes a listing, `apiFetch` (in the browser) posts `{ slug }` or `{ businessId }` to the website's own `POST /api/revalidate` (`app/api/revalidate/route.ts`) with the person's token. The route asks the API who that is (`lib/server/listingRevalidation.ts`): an owner may refresh their own listing (`GET /businesses/me`), an admin any (`GET /admin/businesses/:id`, which also gives the slug, or `GET /users/me`). Then it calls `revalidatePath("/businesses/<slug>")` and `revalidateTag("business:<slug>", { expire: 0 })`, so the next visit renders from fresh API reads, not the cached ones. Anyone else gets 401 or 403 and nothing is rebuilt; a token that isn't an unexpired JWT is turned away before any API request.
- Which writes count is `listingsChangedBy` in `lib/listing/revalidation.ts`: an owner's writes under `/businesses/:slug/…` (not shoppers' `track` and `redeem`, nor redemptions or deleting the listing); admin writes to businesses, photos, keywords (`services`), discounts and `POST /admin/reviews` (the business comes from the path, the request's `listings`, the answer's `emails` or `business_id`, or else the admin business page it was made on); a Premium upgrade and `POST /billing/business/sync` (plan and payment, which can put a listing live). When you add a kind of write that changes a listing, add it there with a test.
- It never gets in the way: it starts after the answer has been read, in the background (`keepalive`, so leaving the page doesn't cancel it), and a failure is only logged; the page then catches up within the minute as before. Repeats for one listing are coalesced: the first goes at once, any more within a second go once at its end (autosave saves while people type).
- Owners and admins open their public page with `components/listing/PublicListingLink.tsx`, a full page load rather than `<Link>`: the browser keeps pages Next prefetched or showed for up to five minutes (`staleTimes.static`), which would show the listing as it was before the change.
- Changes made outside the website (Stripe webhooks, scripts, SQL) still show within about a minute. A shared cache between Vercel and the API (there is none today) would add up to `s-maxage`.
- **Vercel needs no new environment variable or secret for this.** Next on Vercel handles `revalidatePath` and `revalidateTag` from a route handler itself, and the route trusts the caller's own session as checked by the API, not a shared secret. Its API checks send `SSR_API_KEY` like every other server request.

**Images** (`components/photos/StoredPhoto.tsx` for stored photos, `next/image` for the rest):
- `sizes` must describe how wide the image really is at each breakpoint, or phones download desktop-sized files. Work it out from the layout (for example `calc(100vw - 40px)` for a full-width card with 20 px padding) and keep it next to the className it depends on.
- Only the image most likely to be the largest thing on screen gets `important` (eager, high priority): the first search result, the listing page's hero, the home hero (`preload`). Everything else loads lazily.
- Render each image once. A lazy image hidden with `display: none` doesn't load, but an eager one does, so a separate mobile and desktop copy of the same photo downloads it twice.
- Photos with a `blur_data_url` show it while loading (`placeholder="blur"`).
- Allowed widths are in `next.config.ts` (`deviceSizes`, `imageSizes`). Adding one adds a billed variant of every photo. When a photo is approved the API requests the four most-used widths once, so the first visitor doesn't wait for them (API docs, "Image warm-up").

**Measuring.** Use a production build (`pnpm build && pnpm start`): `next dev` doesn't optimise or cache like Vercel does. Check LCP and bytes in Chrome DevTools with the "Slow 4G" or "Fast 3G" preset and 4× CPU slowdown at 390 px wide, and count API requests in the API's log.

## Public listing page

**The hero** (`_components/HeroPhoto.tsx`, rules in `lib/listing/hero.ts`) is the main photo, or else the first gallery photo, which the gallery below then leaves out. On phones it is a 240px rounded card; from `md` a full-width 560px band, with the pilot badge on top for pilot businesses.
- A wide, large photo (at least 1.4 : 1 and 1600px wide) fills the band. Anything else (most owners' photos are portrait or near-square) is shown whole, centred, over a blurred and dimmed copy of itself, so nothing is cropped to a strip; it is never shown wider than the file. The blurred copy is the stored 12px preview, or else the 128px optimised size: never a second full-size download.
- The choice uses the size stored at upload (API migration 051). A photo from before that has no size: it is shown whole, and downloaded at the size a square would need (enough for a portrait; a wide one is a little soft).
- With no approved photo, the hero's place shows `ListingPhotoPlaceholder` ("Photo in review" or "Photos coming soon"), once. There's no stock photo: a generic picture must never pass for the business.
- `HERO_HEIGHT` must match the classes in `HeroPhoto`; `sizes` is worked out from it.

`/businesses/[slug]` shows only what the owner chose to show (`lib/listing/publicDetails`): no Call or Email button when the phone or email is hidden, no hours button when hours are hidden, and no street address or map for online-only businesses or hidden addresses. "Meet the owner" shows a published bio with or without an approved portrait.

**One body, two pages.** Everything from the offer banner to the timeline is `_components/ListingSections.tsx`. The public page renders it, and so does the owner's private preview, `/dashboard/me`, so the preview can't drift from what customers see. The preview feeds it the owner's data (`lib/listing/preview.ts`: a live listing's public photos, or before it's live the owner's approved ones) and says why the listing isn't live in words, never a raw status. It wraps the sections in `components/listing/ListingPreview`, which lays the page out at laptop width and scales it to fit beside the dashboard menu, and makes the buttons inert: `TrackedLink` counts no clicks, and the save and reveal-code buttons are shown switched off. Change the listing page in `ListingSections` and its components, never in the preview. An unknown slug is a real HTTP 404, which needs no `loading.tsx` (or other Suspense boundary) above the page: once streaming has started, Next can only send 200.

## Email

The website sends no email itself:
- Account and billing emails come from the API (one `sendEmail` module, Resend in production, logged to the console in development).
- Password-reset emails come from the API too (`POST /auth/password/forgot`).
- The footer is one layout for every screen: logo, links and, for signed-out visitors, a free account button, on `forest-dark`. The newsletter form came out in Jan 2027 because no newsletter is sent; the API still has `POST /newsletter`.
