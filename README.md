# Check Local First — website

The public website and dashboards for [Check Local First](https://checklocalfirst.com), a directory of independent Reno–Tahoe businesses.

- **Visitors** browse and search listings, save favourites, and can join as a member.
- **Business owners** sign up and pay (Stripe), then manage their listing, hours, photos, services and discounts at `/dashboard`.
- **Admins** review businesses, owners' photos and discounts at `/admin`, and follow up on incomplete listings and stuck signups at `/admin/needs-attention`.

It's a Next.js (App Router) app on Vercel. All data comes from the CLF API (Express, repo `checklocalfirst/checklocalfirst`, hosted on Render), which talks to Supabase and Stripe. This site never holds a secret key.

How the pieces fit together: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). How to make a change: [CONTRIBUTING.md](CONTRIBUTING.md).

## Run it locally

All code runs inside the CLF Docker sandbox, never directly on your laptop (see the sandbox's own README). From the laptop:

```sh
# a shell inside the sandbox, in this repo
docker exec -it -w /work/clf-frontend clf-sandbox sh

pnpm install                # scripts stay blocked; see pnpm-workspace.yaml
cp .env.example .env.local  # then fill in test values (never live keys)
pnpm dev --hostname 0.0.0.0 # http://localhost:3000 on the laptop
```

The site needs the API running for anything beyond static pages: start the backend on port 4000 and set `NEXT_PUBLIC_API_BASE_URL=http://localhost:4000`. With the API down, the home page still renders (without listings).

You need Node 24 and pnpm 12.24 (the sandbox has both). `packageManager` in `package.json` records the exact pnpm version; Corepack uses it if you have that turned on.

## Scripts

| Command | What it does |
|---|---|
| `pnpm dev` | Dev server with hot reload |
| `pnpm build` | Production build (also type-checks) |
| `pnpm start` | Serve a production build |
| `pnpm lint` | ESLint (Next.js core-web-vitals + TypeScript rules) |
| `pnpm typecheck` | `tsc --noEmit`, strict |
| `pnpm test` | Unit tests once (vitest) |
| `pnpm test:watch` | Unit tests, re-running on change |
| `pnpm check` | lint + typecheck + test + build: run before you push |

## Environment variables

Copy `.env.example` to `.env.local`. Every variable is `NEXT_PUBLIC_*`, which means it is built into the JavaScript every visitor downloads: **never put a secret here.**

| Name | Required | What it is |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | yes | CLF API base URL, no trailing slash. Local: `http://localhost:4000` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | yes | Stripe publishable key. Use `pk_test_…` everywhere except production |
| `NEXT_PUBLIC_SITE_URL` | no | Canonical site URL for links, sitemap and social cards. On Vercel it defaults to the production domain |

Vercel sets `VERCEL_ENV` and `VERCEL_PROJECT_PRODUCTION_URL` itself; `robots.ts` uses `VERCEL_ENV` to keep preview deploys out of search engines.

## Folder map

```
app/                  Pages (Next.js App Router). One folder per URL.
  page.tsx            Home (server-rendered, revalidates every 60s)
  businesses/[slug]/  Public listing page
  search/             Search results
  signup/ login/      Account pages. signup?type=business is the step-by-step business
                      signup (signup/_business/); reset-password/ and forgot-password/
                      go through the API
  dashboard/listing/  "Build your listing", one step per URL
  account/            Member area      (RequireAuth: user)
  dashboard/          Business owner   (RequireAuth: business)
  admin/              Admin           (RequireAuth: admin)
components/           Shared UI. FormField, ErrorSummary, StripeCheckout, Header…
  listing/            Listing editors shared by the wizard, signup and dashboard
                      (LocationFields, CategoryPicker, KeywordsEditor, DiscountFields,
                      CompletenessChecklist, ListingPhotoPlaceholder), and the wizard steps
  dashboard/          Pieces shared by the three dashboards (shells, tables, toasts)
  photos/             Owner photo upload, status grid, thumbnails, StoredPhoto (public photos), photo tips
  admin/              Admin pieces: the Reviews page (reviews/), photo review cards,
                      needs-attention tabs, email preview, a business's text history
lib/                  Non-UI code
  api.ts              The only way to call the API (errors, session refresh)
  session.ts auth.tsx The signed-in session and the React hook for it
  normalize.ts        Input rules (phone, email, state, ZIP, links), mirrored from the API
  useFormSubmit.ts    The form hook every form uses
  useFormDraft.ts     Optional "keep what I typed" for long forms
  listing/            The owner's listing: steps, completeness, location rules, public view,
                      text review (which words wait for review)
  text/               wordDiff: the word-level diff the Reviews page shows
  billing/            Business plans, signup and checkout calls
  admin/ directory.ts business-dashboard.ts users.ts …   Typed wrappers per API area
  photos/             Photo statuses and placements, owner photo routes, the upload queue hook
  compressImage.ts    Photo checks before upload: HEIC, size rules, scaling down, thumbnail and blur
  publicCache.ts      How long public pages and API reads are cached (60 s)
docs/                 Architecture notes
public/               Images and static files
*.md at the root      Older API notes from the original build (may be out of date;
                      the API repo is the source of truth)
```

## Deploys

- **Vercel** builds from GitHub: pushes to `main` deploy production and other branches get preview URLs (check Vercel → Project → Settings → Git if that ever changes). Vercel's environment variables hold the real values; nothing secret is read from this repo.
- Vercel uses Node 24 because of `engines.node`. By default Vercel picks a pnpm version from the lockfile; to build with exactly the version in `packageManager`, set `ENABLE_EXPERIMENTAL_COREPACK=1` in the Vercel project. The move to pnpm 12 has not been through a Vercel build yet, so check the first preview deploy's install log.
- **CI** (`.github/workflows/ci.yml`) runs lint, typecheck, tests and a build on every pull request and push to `main`, with placeholder values.
- The API deploys separately (Render). If a change needs a new API route or field, the API has to ship first.

## Dependencies and supply-chain rules

- **pnpm only.** `package-lock.json` is gone; don't use npm or yarn here.
- **Exact versions.** `saveExact` is on, so `pnpm add x` pins `x` exactly.
- **7-day cooldown.** `minimumReleaseAge` refuses any version published less than a week ago, with no exceptions today. For a security fix, first look for a patched release that is already past the cooldown; Next.js, for example, is on 16.4.6 rather than the newer 16.5.0 because 16.4.6 already fixes every advisory against it. If an exception is truly needed, see CONTRIBUTING.md.
- **No install scripts.** Dependency lifecycle scripts are blocked; `allowBuilds` lists the decisions.
- Run `pnpm audit` before a release. Fix critical and high findings first.
