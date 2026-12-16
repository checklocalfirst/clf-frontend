# Guidance for coding agents (and humans in a hurry)

Check Local First's website: Next.js 16 App Router, React 19, strict TypeScript, Tailwind 4, pnpm 12. It talks only to the CLF API (separate repo). Read `README.md` and `docs/ARCHITECTURE.md` first. `CONTRIBUTING.md` has the conventions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Ground rules

- Run code only inside the CLF Docker sandbox (`docker exec … clf-sandbox`), never on the host.
- pnpm only, with exact versions and the 7-day `minimumReleaseAge` in `pnpm-workspace.yaml`. Don't add dependencies without a reason you can state.
- Never put secrets in the repo, the sandbox or `NEXT_PUBLIC_*` variables. Test keys only.
- Don't push to `main`. Don't touch production services.

## Where things are

| Need | Use |
|---|---|
| Call the API | `apiFetch` in `lib/api.ts`, through a typed wrapper in `lib/` |
| Handle an API error | `ApiError` (`status`, `code`, `fields`, `formErrors`) |
| Build a form | `useFormSubmit` + `ErrorSummary` + `FormField` (see `app/account/page.tsx` for a small example) |
| Validate or clean phone/email/state/ZIP/links | `lib/normalize.ts` (`normalizeFields`, `normalizePhoneForDisplay`, …) |
| Keep a long form's input across reloads | `useFormDraft` |
| Current user / token | `useAuth()`, `useToken()` from `lib/auth.tsx` |
| Fetch data in a dashboard | `useApiResource` |
| Redirect after login | only through `safeNextPath` |
| Success/error toast | `useToast()` (dashboards only; form errors go in `ErrorSummary`) |

## Checks before you finish

```sh
pnpm lint && pnpm typecheck && pnpm test && pnpm build   # or: pnpm check
```

`pnpm build` needs `.env.local` (copy `.env.example`; placeholders are fine). It does not need the API running.

## Gotchas

- `useSearchParams` in a prerendered page must sit inside `<Suspense>` (see `app/signup/page.tsx`).
- `localStorage` and `sessionStorage` don't exist during server rendering. Read them in an effect, or in an event handler.
- The `react-hooks` lint rules flag `setState` directly inside effects. Prefer deriving state during render (see the "prev value" pattern in `app/account/page.tsx`).
- The API's success envelope is `{ success, data }`, and `apiFetch` already unwraps it.
- Error messages shown to people must say what to do, in plain English.
