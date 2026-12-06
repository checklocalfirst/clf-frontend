# Contributing

Thanks for helping. People work on this a few hours at a time, so the aim is that anyone can pick up where the last person left off. Leave things a little clearer than you found them.

## Before you start

- Read [README.md](README.md) (running it) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) (how it fits together).
- Run everything inside the CLF sandbox, never on your own machine.
- Use test keys only. Never paste a live Stripe key or the Supabase service-role key anywhere in this repo or the sandbox.

## Branches and pull requests

1. Start from an up-to-date `main`. Make a branch named for the change: `fix/signup-phone-error`, `feat/photo-review-badge`.
2. Keep each PR to one change you can explain in a sentence. Small PRs get reviewed and merged; big ones sit.
3. Run `pnpm check` (lint, typecheck, tests, build) before pushing. CI runs the same.
4. In the PR description, say:
   - what changed and why;
   - how you checked it (what you clicked, which tests);
   - anything the reviewer should look at closely.

   Add screenshots for visual changes.
5. Never push straight to `main`. Vercel deploys `main` to the live site.

If your change needs something new from the API, open the API PR first and say so in both PRs. The API has to be deployed before the website relies on it.

## Commit messages

Write the subject in the imperative, under about 70 characters, saying what the commit does: `Show the API's message when signup fails`. Then a blank line, then a short body saying *why*, if the subject doesn't make it obvious. One logical change per commit.

## Coding conventions

- **TypeScript is strict, with zero `any`.** If you don't know a type, use `unknown` and narrow it.
- **Call the API only through `apiFetch`**, via a typed wrapper in `lib/` (e.g. `lib/business-dashboard.ts`). No raw `fetch` in pages.
- **Forms** use `useFormSubmit` + `<ErrorSummary {...form.summary} />` + `<FormField {...form.field("name")} />`. Don't hand-roll error state.
  - Validate in the browser by throwing `ApiError.validation({ field: "message" })` inside the submit.
  - Phone, email, state, ZIP and link fields use the normalisers in `lib/normalize.ts`, on blur (`normalize` / `onNormalize`) and before sending (`normalizeFields`).
- **Error messages** are plain English and tell the person what to do: "Enter a 5-digit ZIP code", not "Invalid input".
- **Never swallow an error.** If you catch one, show it, rethrow it, or comment on why it's safe to ignore.
- **Comments say why, not what.** The code says what.
- **Reuse before adding.** Check `components/`, `components/dashboard/` and `lib/` first. If you copy something a third time, make it a shared piece instead.
- **Accessibility:**
  - every input has a label;
  - buttons are `<button>` and links are `<Link>`;
  - errors use `FormField`/`ErrorSummary`;
  - don't rely on colour alone.
- **Styling:** Tailwind utility classes, matching the existing colours (`#2c4a34` green, `#423926` text, `#faf6e9` cream).
- **Secrets:** anything `NEXT_PUBLIC_*` ships to every browser. Server-only values don't belong in this repo at all.

## Tests

- Unit tests live next to the code: `lib/foo.ts` → `lib/foo.test.ts`. Run them with `pnpm test` (or `pnpm test:watch`).
- Tests that need a browser DOM start with `// @vitest-environment jsdom`. They use Testing Library: find things the way a person would, by label, role or text.
- Add a test with any change to:
  - `lib/normalize.ts`;
  - `lib/api.ts`;
  - the form hooks;
  - anything to do with signup, payment or sessions.
- If you change a normaliser rule, update `lib/normalize.cases.ts` and make the same change in the API's copy.

## Dependencies

Adding a package is a security decision, not a convenience.

- First check whether the platform or an existing dependency already does it.
- `pnpm add <pkg>` pins an exact version, and refuses versions less than 7 days old.
  - Need something newer for a security fix? First check whether an older, already-cooled-down release is also patched (`pnpm audit` lists the patched versions). Usually one is.
  - If not, add an exact `name@version` entry to `minimumReleaseAgeExclude` in `pnpm-workspace.yaml` for the package and every package it pins that release to (native per-platform packages too), with a comment saying why and the date it can be removed. Say so in the PR. There are none today.
- Install scripts are blocked. If a package truly needs one, add it to `allowBuilds` with a comment, and say why in the PR.
- Say in your PR why the new dependency is worth it.

## Database migrations

Schema changes live in the API repo, under `database/migrations/`:
- give each the next number in order (`NNN_short_name.sql`);
- start each with a header comment saying what it does and why;
- make them safe to run twice where possible;
- apply them with `pnpm db:migrate` there.

The website never changes the schema. If a page needs a new column, add it to the API first, then to the types in `lib/`.
