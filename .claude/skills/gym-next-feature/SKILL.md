---
name: gym-next-feature
description: Use when adding or changing a feature in the Gym Next app (new entity, modal, page, Firestore collection or i18n strings) to follow the project's layering and conventions.
---

# Gym Next — adding a feature

Stack: Next.js 16 (App Router), React 19, Firebase (client SDK + firebase-admin), TanStack Query v5 with IndexedDB persister, react-hook-form + zod v4, next-intl (uk default, en), Tailwind v4, motion, sonner, @tabler/icons-react. Package manager: pnpm only.

## Layers (follow in this order)

1. **Type** — `types/<entity>.ts`, re-export from `types/index.ts`.
2. **Schema** — `lib/schemas/<entity>.schema.ts` (zod), re-export from `lib/schemas/index.ts`. Error messages are i18n keys (e.g. `"title_too_small"`), never human text.
3. **Reads** — `lib/services/<entity>.ts` (Firestore client SDK, `db` from `lib/config/firebaseConfig`). Return typed data, catch and `console.error`, return a safe empty value.
4. **Writes** — `lib/mutations/<entity>.ts` (client-side Firestore writes, not server actions). Real server actions (Admin SDK, `"use server"`) go in `lib/server/actions/`. Use `writeBatch` for multi-doc writes, `serverTimestamp()` for dates.
5. **Hook** — `hooks/useServices/use<Entity>.ts` with `useQuery({ queryKey: queryKeys.<entity>(userId), enabled: !!userId })` — add the key to `lib/queryKeys.ts` (per-user keys start with `[entity, userId]`); never inline key arrays.
6. **Page** (if a new route) — app pages go in the `(app)` route group: `app/(app)/<route>/page.tsx` (providers + `AppShell` come from `app/(app)/layout.tsx`; the public landing is `app/(marketing)`, the admin panel `app/(admin)/admin`). The page stays a server component: `generateMetadata` (title via `getTranslations`) + render the client view `components/<area>/<Area>Page.tsx`; wrap in `<Suspense>` if the view uses `useSearchParams`.
7. **UI** — components in `components/<area>/`; modals in `components/modals/<name>/` registered in `ModalRenderer.tsx`, opened via `useModal().open("<type>", data)`. After a mutation: `queryClient.invalidateQueries({ queryKey: queryKeys.<entity>(user.uid) })` and a sonner toast.
8. **i18n** — add every new key to BOTH `messages/uk.json` and `messages/en.json` under the matching top-level namespace (app, home, library, history, stats, settings, common, notification, schedule, exercise, routine, ai, workout, measurements…). Call `useTranslations("ns")` only at component top level, never inside loops or callbacks.

## Rules

- Naming: files and folders that export a React component are PascalCase (`SetInput.tsx`, `ui/form/Input/index.tsx`); hooks, utils, stores and other modules are camelCase (`useAuth.ts`, `navMenu.tsx`, `pwa.ts`); grouping folders (areas, modal names, `create`/`edit`) are lowercase. Private subcomponents of a folder go in `_components/` (one underscore).
- No hardcoded UI text, including toasts, `aria-label`, `sr-only`, placeholders and error messages: everything goes through next-intl. Server code returns error codes, the client translates them (`useAiErrorMessage`, `authErrorKey` in `lib/errors/`).
- Changed the shape of cached data or a query key? Bump `QUERY_CACHE_SCHEMA_VERSION` in `lib/config/queryCache.ts` so old persisted caches are dropped.
- Never write `users/{uid}.subscribed` or `createdAt` from the client — they are server-only (Admin SDK). The user doc is created by the `initUserDoc` server action (`lib/server/actions/user.ts`); new server actions go to `lib/server/actions/`.
- Premium gating in UI uses `params.subscribed.isActive` from `UserPreferencesProvider`; the server must re-check.
- Subscription logic lives only in `lib/subscription.ts`: read raw data with `parseSubscription()`, decide access with `isSubscriptionActive()`. Never compare `plan`/`status`/`expiresAt` by hand.
- Anything with `"use server"` must use `adminDb`/`adminAuth` from `lib/firebase/firebase-admin.ts`, never the client `db`, and must verify the idToken.
- No `console.log`, no `any`, no `@ts-ignore` in committed code. Errors you catch and swallow go through `reportError(error, message, context?)` from `lib/monitoring.ts` (console + Sentry); never put PII in `context`.
- Decide who writes new data using "Who writes what" in `docs/PROJECT_STATUS.md`: user's own training data → client (offline) + shape validation in `firestore.rules`; money, limits, accounts → server only.
- Firestore rules change? Update `firestore.rules`/`storage.rules` and `tests/rules/*.test.ts` in the same change; run `pnpm test:rules`. New per-user data goes under `users/{uid}/...` (covered by the owner rule); new top-level collections are denied until a rule is added. The client cannot create or delete `users/{uid}` — do that via server actions.

## Done checklist

- [ ] `pnpm lint` and `npx tsc --noEmit` pass
- [ ] Keys present in uk + en
- [ ] Query invalidated after mutation
- [ ] Works offline-first (no crash when Firestore is unreachable)
- [ ] Premium-only features gated in UI and on the server
