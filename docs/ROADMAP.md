# NextForma — Improvement Roadmap (October 2026)

Priorities: P0 — security/revenue, P1 — bugs, P2 — hygiene and tooling, P3 — architecture, P4 — new features.
Estimates are rough, for a single developer. The "why" behind each item is in [PROJECT_STATUS.md](./PROJECT_STATUS.md).

**Hosting:** production runs on **Vercel** (env vars and secrets in Vercel project settings; Sentry via the Sentry ↔ Vercel integration; preview deployment per PR). Firebase App Hosting (`apphosting.yaml`, Secret Manager) is set up but disabled.

**Context:** the app has no real users yet. Data schemas can change freely, test data in Firestore can be wiped, and no migrations or backward compatibility are needed. This is the cheapest moment for breaking changes.

## Stage 0 — Security & monetization (P0, ~3–4 days)

Order inside the stage: 0.4 (schema) → 0.3 → 0.1 → 0.2 → the rest. Rules and server-side user creation both depend on the shape of `subscribed`.

- [x] 0.4 Single source of truth for subscriptions: `subscribed: { plan, status, expiresAt, freeAiTries }`; `isActive` is computed on the server; the guard and the UI read the same thing. No migration needed — wipe existing test user docs.
  - Done: `lib/subscription.ts` (`parseSubscription`, `isSubscriptionActive`, `toUserSubscription`) + `lib/schemas/subscription.schema.ts`; used by the AI guard and `getUserParams`.
- [x] 0.3 Create the user document with `subscribed` on the server (Cloud Function `beforeUserCreated`/`onCreate` or a server action with the Admin SDK). Remove `subscribed` from `ensureUserDoc`.
  - Done: server action `initUserDoc(idToken)` in `lib/server/actions/user.ts` (Admin SDK, idempotent transaction), called from `ensureUserDoc` after every sign-in. `setUserParams` can no longer write `subscribed`/`createdAt` (type + runtime check); rules in 0.1 enforce it.
- [x] 0.1 Add `firestore.rules` + `storage.rules` to the repo and wire them into `firebase.json`; owners read/write only `users/{uid}/**`; `subscribed` is read-only for the client; `exercises` is read-only.
  - Done: client can't create/delete `users/{uid}` or touch `subscribed`/`createdAt`; `exercises` is public read-only; Storage allows owner-only images < 5 MB under `users/{uid}/`, `preview/` (catalog images) is public read-only. Account data deletion moved to the `deleteUserData` server action (`recursiveDelete` + Storage prefix delete, requires login < 5 min) — part of 3.2 pulled forward; it now also deletes `workoutHistory`. Deploy: `firebase deploy --only firestore:rules,storage`.
- [x] 0.2 Firebase Emulator + rules tests (`@firebase/rules-unit-testing`): foreign uid, changing `subscribed`, writing to `exercises`.
  - Done: `tests/rules/*.test.ts` (Firestore + Storage, Vitest), emulators in `firebase.json`, `pnpm test:rules` runs them on a `demo-` project (no real resources). Requires Java 21+ (`brew install openjdk@21`); firebase-tools is a devDependency. Will run in CI in 2.8.
- [x] 0.5 Gemini server actions read data only via `adminDb` (separate `lib/server/*` modules with `import "server-only"`).
  - Done: `lib/server/data/{exercises,routines,serialize}.ts`. Routine exercise refs are resolved only for `exercises/*` and the caller's own `users/{uid}/exercises/*` (Admin SDK bypasses rules). Admin values are serialized to plain JSON (Timestamp → ms, ref → path).
- [x] 0.6 AI limits: charge a try only after a successful response (or refund on failure), decrementing `freeAiTries` inside a Firestore transaction so parallel requests cannot bypass the limit; rate limit premium users too (e.g. N/day); cap message and history length; validate client-sent history with zod.
  - Done: `withAiTry(idToken, run)` in `guard.ts` — atomic reserve → run → refund on failure/throw. Premium: `PREMIUM_DAILY_AI_LIMIT = 50`/UTC day in server-only `users/{uid}.aiUsage` (protected by rules + test). Inputs validated with `AI*RequestSchema` before charging (comment ≤ 500, chat message ≤ 2000, history ≤ 10 × 8000). Fixed: chat sent the new message twice.
- [x] 0.7 Validate Gemini responses with zod `safeParse`; generate Gemini schemas with `z.toJSONSchema()`.
  - Done: response schemas in `lib/schemas/ai-response.schema.ts`; `generateStructured({ prompt, schema })` sends `responseJsonSchema` generated from zod and returns `safeParse` data (invalid JSON/shape → error, try refunded by `withAiTry`). Removed `any` from `client.ts`.
- [x] 0.8 Validate the `locale` cookie against `i18n/locales.ts`, fall back to `uk`.
  - Done: `isLocale` / `DEFAULT_LOCALE` in `i18n/locales.ts`; used in `i18n/request.ts` and `setUserLocale` (ignores unknown values).
- [x] 0.9 Verify `.env.local` was never committed (`git log --all -- .env.local`). If it was — rotate all keys (Gemini, Firebase service account), not just purge history. App Hosting secrets via Secret Manager in `apphosting.yaml`. (App Hosting is now disabled; on Vercel the same values live in Project → Settings → Environment Variables.)
  - Checked 2026-10-15: no `.env*` file in any of 282 commits (all branches); no private keys, service-account JSON or `AIza…` keys in history; `.gitignore` covers `.env*`. No rotation needed.
  - `apphosting.yaml`: public `NEXT_PUBLIC_FIREBASE_*` (BUILD + RUNTIME) and `FIREBASE_PROJECT_ID` as values; `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `GEMINI_API_KEY` as Secret Manager refs (`firebaseClientEmail`, `firebasePrivateKey`, `geminiApiKey`) — create them with `firebase apphosting:secrets:set`.

## Stage 1 — Bugs (P1, ~0.5 day)

- [x] 1.1 `hooks/useAuth.tsx`: remove `import { subscribe } from "diagnostics_channel"`.
- [x] 1.2 `Plans/index.tsx`: move `useTranslations` out of `.map()` to the top level.
- [x] 1.3 `layout.tsx`: `lang={locale}` from `getLocale()`; `Inter({ subsets: ["latin", "cyrillic"] })`; remove `maximumScale: 1`.
- [x] 1.4 `tsconfig.json`: remove `"data/navManu.еs"` and `"lib/schemas/schedule.schema/ts"` from `include`.
- [x] 1.5 `pnpm-workspace.yaml`: `'@google/genai': false` (or true). Also `re2: false` (optional native dep of firebase-tools).
- [x] 1.6 On logout: `queryClient.clear()` + `del("REACT_QUERY_OFFLINE_CACHE")` (otherwise the next user on the same device sees cached data — must be done before launch).
  - Done in `QueryProvider`: clears the query cache and the IndexedDB copy whenever the signed-in uid changes (logout, account deletion, account switch).
- [x] 1.7 `themeColor` as an array for light/dark.
- [x] 1.8 Offline workouts lose data (found 2026-10-20): the draft was written but never read back (and keyed by a random workout id), and finishing offline dropped the workout (`getDoc` for records threw before `addDoc`; memory-only Firestore cache).
  - Done: Firestore uses `persistentLocalCache` (multi-tab) + `ignoreUndefinedProperties` — pending writes survive reloads and are re-sent on reconnect. `writeWorkoutSession` writes history first with the workout id as doc id (idempotent), returns without waiting for the network (`synced` promise); records are a separate best-effort write that is skipped if current records can't be read (`writeWorkoutRecords`, `bestSetsByExercise` in `lib/domain/records.ts` + tests).
  - Resume: drafts are keyed by uid + routine id (`lib/workoutStorage.ts`), restored when the workout opens with a "Start over" toast action; the home `WorkoutCard` shows "Continue" / "Start over" (with sets done) instead of "Start workout" when a draft exists (`useStoredDraft`, `useSyncExternalStore`), removed after finish; other users' drafts are cleared on user change.
  - Fallback: a finished workout is kept as a `workout-pending-*` copy until the server confirms it; `usePendingWorkoutSync` (AppShell) re-sends it on sign-in and `online`. Offline finish shows a "saved on this device, will sync" toast; sync failures go to Sentry + error toast.
  - Tests: `tests/e2e/offline.spec.ts` (restore after reload; finish offline → reconnect → doc appears in the emulator).

## Stage 2 — Packages, tooling & safety net (P2, ~2–3 days)

- [x] 2.1 Remove `@headlessui/react`, `@tailwindplus/elements`, `@tanstack/query-sync-storage-persister`, `@vercel/speed-insights`, `package-lock.json`. Add `"packageManager": "pnpm@…"`.
- [x] 2.2 `@types/node` → 22+.
- [x] 2.3 Prettier (+ `prettier-plugin-tailwindcss`), Husky + lint-staged.
  - `.prettierrc.json` (printWidth 120, matches existing style), `pnpm format` / `format:check`; pre-commit runs Prettier on staged files. ESLint joins lint-staged in 2.4 after the cleanup.
- [x] 2.4 ESLint: `no-console` (warn, allow error), `@typescript-eslint/no-explicit-any`, `react-hooks/rules-of-hooks` (error). Clean up ~51 `console.log` / `any` / `@ts-ignore`.
  - Part 1 done: rules added (`no-console` warn w/ warn/error allowed, `no-explicit-any` error, `ban-ts-comment`, `rules-of-hooks` error); all `any`, `console.log` and `@ts-ignore` removed; fixed conditional hook in AI chat, missing `key`, impure render, module-level state in AppShell, unrendered `t("emptyEmail")`. Part 2: removed ~97 unused imports/vars and dead code, replaced setState-in-effect with derived state / render-time adjustment (documented disables only for mount-only browser reads and DOM measurement). `pnpm lint`: 0 errors, 5 `<img>` warnings (blob previews, Storage URLs). ESLint runs in lint-staged.
- [x] 2.5 Scripts: `typecheck`, `test`, `test:e2e`, `format`.
  - Scripts: `typecheck`, `test` (unit), `test:watch`, `test:rules`, `format`. `test:e2e` comes with Playwright in 2.7.
- [x] 2.6 Vitest + Testing Library: records, volume, weekly periods, guard, zod schemas.
  - Pure logic moved to `lib/domain/*` (records, volume, periods, schedule) and covered with Vitest (`vitest.config.mts`), plus `lib/subscription` and AI request/response schemas. Testing Library (component tests) and guard tests with mocked Admin SDK — later.
- [x] 2.7 Playwright e2e smoke (moved from 4.7): login → workout → history → stats. Main safety net for the Stage 3 refactors.
  - `pnpm test:e2e`: Playwright (Pixel 7 profile) against Auth/Firestore/Storage emulators on a `demo-` project; `tests/e2e/global-setup.ts` seeds a verified premium user with a routine on every weekday. Smoke: login → start workout → complete set → finish → history → stats. App connects to emulators only when `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true`; Admin SDK skips credentials when emulator hosts are set.
- [x] 2.8 GitHub Actions: lint + typecheck + test + build (+ e2e against the emulator) on every PR.
  - `.github/workflows/ci.yml` on PRs and pushes to `master`: job 1 — format check, lint, typecheck, unit tests, build (demo Firebase config, no secrets); job 2 — Java 21 + Playwright, `test:rules` and `test:e2e` on emulators, report uploaded on failure. Next: make both jobs required checks in GitHub branch protection.
- [x] 2.9 Sentry (or Crashlytics) for the client and server actions.
  - `@sentry/nextjs`: `instrumentation.ts` (+ `onRequestError`), `instrumentation-client.ts`, `app/global-error.tsx`, `withSentryConfig` (tunnel `/monitoring`, source maps only with `SENTRY_AUTH_TOKEN`). Disabled without `NEXT_PUBLIC_SENTRY_DSN` (dev/CI/e2e). `lib/monitoring.ts` `reportError`/`reportIssue` used in AI guard/client, workout save, Admin data readers, account deletion; Sentry user = uid only, no replay, `sendDefaultPii: false`. Env template in `apphosting.yaml`.

## Stage 3 — Architecture & cleanup (P3, ~1–2 weeks, incremental)

No users yet, so this is the cheapest time to do it — start right after Stage 2 instead of postponing.

- [x] 3.1 `lib/actions` (client-side writes) → `lib/mutations`; real server actions → `lib/server/actions`.
  - Done: client Firestore writes in `lib/mutations/*`; Gemini server actions in `lib/server/actions/ai/*`; their helpers (`client.ts`, `guard.ts`) in `lib/server/ai/` with `import "server-only"` (they had none before). Skills and comments updated.
- [x] 3.2 Move critical writes to the server: ~~account deletion~~ (done in 0.1), records, subscription. Decide and document which writes stay client-side (and can work offline — workout sets, notes) vs server-only (subscription, AI tries, account) — this defines the scope of 4.2.
  - Decided: records stay client-side (offline; server can't protect data the user writes about themselves, history is client-written anyway); subscription is already server-only (0.1/0.3), payments webhook comes in 4.1. Instead `firestore.rules` validate the shape of `workoutHistory` (`startedAt` timestamp, doc id = workout id, list/number limits), `stats/records` (≤ 500 entries) and `stats/progress` (known fields, lists) + rules tests. Table "Who writes what" in `docs/PROJECT_STATUS.md`.
- [x] 3.3 Return error codes (`NO_FREE_TRIES`, `AI_RATE_LIMIT`) and translate them via next-intl.
  - Done: `lib/errors/ai.ts` (`AI_ERROR_CODES`, `AiFailure`); Gemini client, guard and all AI actions return codes; client translates via `useAiErrorMessage()` (`ai.errors.*`). Auth errors via `authErrorKey()` → `auth.errors.*` (replaces the Ukrainian `AUTH_ERRORS` map). Also moved remaining hardcoded UI strings to messages (AI toasts, chat `alert` → toast + "no tries" text, social login, `Select` defaults, quick-workout placeholder, `aria-label`/`sr-only`), fixed missing en `ai.modal.confirm.confirmSchedule`. Unit test: uk/en key parity + every AI code translated.
- [x] 3.4 Naming: `shedule.ts`→`schedule.ts`, `navManu.tsx`→`navMenu.tsx`, `TypewritterText`→`TypewriterText`; one `_components` convention and one file-casing convention.
  - Done: renames above + `LoginWIth`→`LoginWith`, `AI/__components`→`AI/_components`, `utils/PWA.ts`→`pwa.ts`. Convention (in the `gym-next-feature` skill): component files and component folders PascalCase (`SetInput.tsx`, `ui/form/Input/`, `ModalProvider.tsx` ← `modal-store.tsx`, `ThemeProvider.tsx`, `UserPreferencesProvider.tsx`); other modules camelCase; grouping folders lowercase; private subcomponents in `_components/`.
- [x] 3.5 `useAuth.tsx` (a provider) → `providers/AuthProvider.tsx`, hook separately.
  - Done: provider in `providers/AuthProvider.tsx` (exports `AuthProvider`, `AuthContext`), hook in `hooks/useAuth.ts`; imports of `useAuth` unchanged.
- [x] 3.6 Query key factory (`lib/queryKeys.ts`).
  - Done: `lib/queryKeys.ts`; all `useQuery`/`invalidateQueries`/`setQueryData` use it. Per-user keys are `[entity, userId, ...]` so `.all(uid)` invalidates every list of that user; the public catalog moved to `commonExercises` (was `["exercises"]`, a prefix of the user's `["exercises", uid]`).
- [x] 3.7 Server components for the layout and static parts.
  - Done (slimmed): data is per-user and auth exists only in the browser (Firebase client SDK, offline-first), so pages can't be server-rendered with content. Instead every `app/**/page.tsx` is a server component that only sets metadata (per-page `<title>` via next-intl, layout template `%s · NextForma`) and renders a client view from `components/<area>/<Area>Page.tsx`; pages using `useSearchParams` (settings, auth/action) get a `Suspense` boundary. Layout was already a server component. Revisit real SSR only with server sessions (session cookies + Admin SDK).
- [x] 3.8 `MuscleSchema`: move SVG paths into data + one render component.
  - Done: path data in `components/widgets/MuscleSchema/data/{manFront,manBack,womanFront,womanBack}.ts` (typed `BodyViewData`: ordered muscle/outline layers, ids checked against `MuscleGroup`), one renderer `BodyView.tsx`; the four 370–530-line view components are gone (1856 → ~730 lines). Verified pixel-identical against the old SVGs (headless Chromium diff). For 4.8 add a per-muscle intensity/class prop to `BodyView`.
- [x] 3.9 PWA: `@ducanh2912/next-pwa` → Serwist (`@serwist/next`), verify offline mode.
  - Done: the old plugin was a webpack plugin, and Next 16 builds with Turbopack, so production most likely had no service worker at all. Now Serwist in configurator mode (`serwist.config.js`, `pnpm build` = `next build && serwist build`) — chosen over `@serwist/turbopack` because its route handler crashes on Vercel (serwist#360). Worker `app/sw.ts`: Firebase APIs network-only (Firestore keeps its own offline cache), `/_next/image` SWR and Storage images CacheFirst (as before), Serwist `defaultCache` for pages/assets, `/~offline` fallback page. Registered by `components/widgets/ServiceWorker.tsx` (production only, no reload on reconnect).
  - Verify after deploy: DevTools → Application → Service workers shows `/sw.js`; open the app once, go offline, reload → app opens; unvisited page → offline page.
- [x] 3.10 Tie the persister `buster` to the data schema version.
  - Done: `QUERY_CACHE_SCHEMA_VERSION` in `lib/config/queryCache.ts` → persister `buster` (now `v3` because keys changed); bump on any cached-shape/key change (rule in the feature skill). Not tied to the build id so deploys keep the offline cache. `gcTime` = persister `maxAge`.
- [ ] 3.11 _(deferred 2026-10-22)_ Feature-based structure ("FSD-lite"), one feature per PR, after Stages 0–2. See [Target structure](#target-structure-fsd-lite).
  - Deferred: ~200 of 233 files would move and ~190 get import edits (~730 import lines), ~180 cross-feature imports need public `index.ts` APIs, while the current layers (types → schemas → services → mutations → hooks → components) are consistent and documented in the skills. Gain for one developer at ~15k lines is small. Revisit when: ~25k lines, a second developer, or code must be shared with another app.
  - A future admin panel doesn't need it: plan is an `/admin` route group in the same app (own layout without `AppShell`, `admin` custom claim, server actions guarded by `requireAdmin(idToken)`). A separate app (monorepo) would instead need a small `packages/shared` (types, schemas, `lib/domain`, Firebase config — ~30–40 files), not full FSD.
  - [ ] Create `shared/` (ui, lib, config) and `server/` (Admin SDK, server actions, AI guard, `import "server-only"`).
  - [ ] Migrate features one by one, smallest first: `progress` → `history` → `exercises` → `routines` → `schedule` → `workouts` → `ai` → `subscription` → `auth`.
  - [ ] Each feature exposes a public API via `index.ts`; no deep imports into another feature's internals.
  - [ ] Enforce boundaries with ESLint (`eslint-plugin-boundaries` or `import/no-restricted-paths`): `shared` never imports from `features`/`server`; features import each other only through `index.ts`; client code never imports `server/`.
  - [ ] `app/` stays routing-only (thin `page.tsx`/`layout.tsx` composing features).
- [x] 3.12 Form controls: accessibility and mobile input. Reviewed 2026-10-22: no visual gain from a library (React Aria / Radix are unstyled, the look stays ours); the value is in fixing real bugs and a11y gaps.
  - Done 2026-12-09, all hand-made (no new dependencies):
  - 3.12.1 `SetInput`: a set completes with reps > 0 and any weight (bodyweight exercises). Fields are `type="text"` with `inputMode="decimal"`/`"numeric"` and keep the raw text while typing ("62,5", "62."), parsed on every change and normalised on blur/step — pure helpers in `lib/domain/numberInput.ts` + tests. Step 2.5 kg / 5 lb, snapping to the grid. −/+ keep their 32 px look but have a 44 px hit area (`::after`), fields are 40 px high. Visible `<label>` per field, row is `role="group"` "Set N", translated `aria-label`s (en text unchanged, so e2e selectors still match), "Complete set" has `aria-pressed`. Smoke e2e now types "62,5" and checks the disabled state.
  - 3.12.2 `Tabs`: `tablist`/`tab`/`tabpanel`, `aria-selected`, roving `tabIndex`, ←/→/Home/End. `ChipGroup`: `fieldset` + `legend`, error linked via `aria-describedby`. `Input`: `useId` instead of a shared `"input"` id, `aria-invalid` + `aria-describedby`, translated "Show password" toggle with `aria-pressed`. Translated `Select` "Loading..."/placeholder and the modal "Close". Deleted `Stepper`.
  - 3.12.3 `ModalWrapper`: `role="dialog"`, `aria-modal`, `aria-labelledby` (title) or `aria-label` (header-less workout modals); `hooks/useDialogFocus.ts` focuses the panel on open, traps Tab/Shift+Tab and returns focus to the opener. Escape is ignored if a nested control already handled it (`defaultPrevented`). The "blur inputs on scroll" handler became `onTouchMove` — on scroll it also fired when Tab scrolled a field into view and dropped focus out of the dialog.
  - 3.12.4 `Select`: trigger with `aria-haspopup="listbox"`/`aria-expanded`, opens with ↓/↑; searchable — the search field is a `combobox` with `aria-activedescendant` over a `listbox`; plain — the `listbox` itself takes focus. ↑/↓/Enter/Home/End, Esc closes only the list (focus back to the trigger), Tab closes it. Custom values ("Use “…”") are a regular option. The menu is `position: fixed` and portals into a layer inside the dialog (`components/shared/PopoverLayer.tsx`), so the modal's scroll container no longer clips it, and it stays inside the focus trap and `aria-modal`; outside modals it portals into `body`. Without a visible `label` the control is named by `ariaLabel` or the placeholder (settings Selects pass `ariaLabel`).
  - Checked in a local harness page (Chrome, Pixel 7 viewport): tab keyboard nav, focus trap/restore, keyboard select/search/custom value, Esc layering, menu following scroll, 44 px hit area. Not yet checked: VoiceOver on iPhone, real `SetInput` decimal entry on iOS Safari.
  - Optional later: React Aria `NumberField` if iOS still has locale/decimal problems.
- [x] 3.13 Route groups + public landing page (planned 2026-12-09). Today the root layout wraps every page in `AuthProvider`/`QueryProvider`/`AppShell` and `/` is the app home, so a landing page would ship the Firebase client and render client-side.
  - Done 2026-12-09 (structure + placeholder landing): root `app/layout.tsx` keeps html/body, fonts, theme, next-intl, cookie banner, service worker. `app/(app)/layout.tsx` — `AuthProvider` → `QueryProvider` → `UserPreferencesProvider` → `ModalProvider` → `AppShell`; app routes moved there, app home is `/home` (`app/(app)/home`). `app/(marketing)` — server-rendered landing at `/` (`components/landing/*`), no Firebase requests; header has "Log in" / "Sign up".
  - Auth from the landing: links to `/home?auth=login|register`; `components/auth/AuthQueryOpener.tsx` opens the auth modal (`open("auth", { mode })`, `AuthModal` starts on the sign-up form for `register`) and removes the param.
  - Signed-in users on `/`: hint cookie `nf_session` (`lib/sessionHint.ts`, set/cleared in `AuthProvider` on every auth change) + `proxy.ts` (matcher `/`) redirects to `/home` before render. UX only, not auth.
  - Updated: nav home link and the protected-route redirect → `/home`; `manifest.ts` `start_url: "/home"` with `id: "/"` (keeps installed-PWA identity); e2e open `/home`; `tests/e2e/landing.spec.ts` (header link opens the sign-up modal, hint cookie skips the landing, `/admin` asks signed-out visitors to sign in).
  - Next: real landing copy/visuals/screenshots, OG image, theme/language switch on the landing.
- [x] 3.14 Admin panel (planned 2026-12-09; built in Stage 5, done 2026-12-16), as outlined in 3.11: `(admin)/admin/*` route group with its own layout (no `AppShell`), `admin` custom claim (set via Admin SDK script), every server action guarded by `requireAdmin(idToken)` in `lib/server/*` (`import "server-only"`). Reads/writes go through the Admin SDK, so `firestore.rules` stay unchanged (no client access to other users' data). Server-rendered tables would need session cookies (see 3.7) — optional; client pages calling guarded server actions are enough to start. Scope (exercise catalog, users/subscriptions, AI usage) — to be decided. Rules/e2e: non-admin gets no data from admin actions.
  - Stub done 2026-12-09: `app/(admin)/admin` (own layout with `AuthProvider` only, `noindex`), `components/admin/AdminGate.tsx` (signed out → sign-in link; checks access with a fresh token via the `checkAdminAccess` server action), placeholder `AdminPage` with the three sections. `lib/server/auth/requireAdmin.ts` (`verifyIdToken(token, true)` + `admin === true` claim) — call it first in every admin action. Grant/revoke: `pnpm admin:set <email> [--revoke]` (`scripts/set-admin.mjs`, reads `.env.local`, keeps other claims).
  - Scope decided 2026-12-10: see [Stage 5 — Admin panel](#stage-5--admin-panel-p4). Theme/language toggles added (`components/admin/AdminActions.tsx`).

## Stage 4 — Product (P4, after stabilization)

- [ ] 4.0 Before charging money: move Vercel from Hobby (non-commercial) to a paid plan; give Preview deployments a separate Firebase project (today previews use production Firestore/Auth).
- [ ] 4.1 Payments: Stripe/LemonSqueezy + webhook → server-side `subscribed` update (depends on 0.3–0.4).
- [ ] 4.2 Reliable offline workout logging with a sync queue — only for the client-side writes defined in 3.2 (see "Who writes what" in `docs/PROJECT_STATUS.md`). Builds on 1.8 (Firestore persistent cache + draft resume); 4.2 covers the rest: other offline writes (notes, progress, routines), conflict handling, sync status in the UI.
- [x] 4.3 Rest timer (done 2026-12-16): starts when a set is checked off (can be turned off), panel above "Finish" with a ring, ±15 s and skip; at the end a beep, vibration and a "Time for your set" panel with the overtime. Default length, an own length per exercise, auto-start, sound and vibration in a sheet (footer button or the panel), saved to `users/{uid}.restTimer`. Counts from the end time, so a locked phone doesn't make it drift; a signal while the screen is locked needs push (4.4). Logic in `lib/domain/restTimer.ts`.
- [ ] 4.4 Scheduled push reminders (FCM).
- [x] 4.5 1RM estimate and CSV export (done 2026-12-23). Epley on completed sets up to 12 reps (`lib/domain/oneRepMax.ts`). Stats → Records: "Strength" card (Premium) with an exercise picker, the per-workout best over 12 weeks, change and working weights (90/80/70/60%); record cards show ≈1RM; records keep the best estimate (`e1rm`, updated even without a heavier set). Workout: the record block shows the record set, ≈1RM and 75%; a "New 1RM record" toast when a set beats the best known estimate (not for exercises without a record yet, not in quick workouts). Settings → My data: CSV export (all time / year / 3 months), one row per set with ≈1RM, free for everyone.
- [ ] 4.6 Analytics (Firebase Analytics / PostHog): subscription funnel.
- [ ] 4.7 Extend e2e coverage (AI flows, subscription, offline) — base smoke suite lives in 2.7.
- [x] 4.8 Trained muscles (done 2026-12-16): heat map on `MuscleSchema` by completed sets (an exercise with several groups counts for each). History page: a "Trained muscles" card for the last 7 / 30 days (30 days loaded only when opened) with the top groups and the body regions left out; an expanded workout card in history shows its own small schema and groups. Logic in `lib/domain/trainedMuscles.ts`. There is no finish-summary screen yet, so nothing was added there.
  - Data: workout exercises already snapshot `muscleGroup` (optional in `types/workout.ts`) — make it required when saving; derive per-muscle sets/volume in `lib/domain/*` (pure + Vitest), reusing volume/periods logic.
  - UI: `MuscleSchema` today only takes `selectedMuscles` (on/off) — add an intensity mode (heatmap by sets or volume) plus a legend; read-only (`clickable={false}`). Easier after 3.8 (paths as data).
  - Nice to have: "not trained for N days" hint for neglected muscles; secondary muscles per exercise (schema change, catalog + AI prompts) — later.

## Stage 5 — Admin panel (P4)

Scope decided 2026-12-10 (prototype: Design canvas "NextForma admin prototype" — Overview, Users, Exercise catalog). Builds on the 3.14 stub.
Rules for every section: data is read and written only by server actions in `lib/server/actions/admin/*` that call `requireAdmin(idToken)` first (Admin SDK, `import "server-only"`); `firestore.rules` stay unchanged; destructive actions ask for confirmation; UI strings in `admin.*` (uk + en).

Order: 5.1 → 5.2 → 5.3 → 5.4 → 5.5 (users and catalog remove manual work in the Firebase console; the overview is useful once there is something to count).

- [x] 5.1 Users (done 2026-12-10).
  - Search index: `users/{uid}.account` `{ email, emailLower, role, disabled }` (`lib/userAccount.ts`), written by `initUserDoc` on every sign-in (also backfills `createdAt`), by admin actions and by `pnpm admin:set`; server-only in `firestore.rules` (+ rules test). Auth stays the source of truth; the list joins Auth (`getUsers`) and the doc (`toAdminUserRow` in `lib/admin/users.ts` + tests).
  - `lib/server/actions/admin/users.ts`: `listAdminUsers` (email prefix search on `account.emailLower`, exact uid; browse newest first with filters on indexed fields — `firestore.indexes.json`; 25 per page, "Show more"), `getAdminUser` (counts of workouts / routines / own exercises, last workout), `grantPremium` / `cancelPremium` (`grantManualPremium` / `cancelSubscription` in `lib/subscription.ts`, extend from the end of an active subscription; `subscribed.source` = `manual`, `note` = reason), `resetAiDaily`, `restoreFreeTries`, `setAdmin`, `setDisabled` (+ revoke sessions), `deleteUserAccount` (shared `deleteUserDataByUid`). Each: `requireAdmin` → zod → Admin SDK → `logAdminAction` (`adminLog`, closed to clients). Own account: rights, blocking and deletion return `SELF_ACTION`. Error codes in `lib/errors/admin.ts`, translated `admin.errors.*`.
  - UI `/admin/users`: shared `Input` (search), `Tabs` (filters), `Select`, `Button`, `SkeletonBone`; accordion of users, one open at a time (`?uid=` in the URL); card sections Subscription / AI / Data / Access, inline confirmation for risky actions (`ConfirmButton`). In-memory query cache + toasts in `AdminProviders`. `QUERY_CACHE_SCHEMA_VERSION` → 4 (`subscribed.source/note`; `account`/`aiUsage` no longer in user params). `PREMIUM_DAILY_AI_LIMIT` moved to `lib/config/aiLimits.ts`.
  - Deploy: `firebase deploy --only firestore:rules,firestore:indexes`. Existing accounts get `account` on their next sign-in.
  - Checked with a local harness (fake server data): list, accordion, filters, search, grant toast, inline confirm, phone layout. Not yet run against real Firebase/emulator — 5.7 e2e.
- [x] 5.2 Exercise catalog (done 2026-12-14).
  - Catalog docs gain `status` (`draft` / `published` / `archived`; no field = published, so old docs need no migration) and an optional `equipment` (least needed: `bodyweight-only` < `home-dumbbells` < `gym`; not set = fits any setup). `lib/domain/catalog.ts` (+ tests): the app catalog (client and server reads) drops drafts and archived exercises; the AI routine/schedule generators pick only exercises that fit the user's equipment, and the muscle filter now matches whole keys (`traps` no longer matches `traps-middle`). Catalog `staleTime` 24 h → 1 h, so admin edits reach users within an hour. `QUERY_CACHE_SCHEMA_VERSION` → 5.
  - No deletion: workouts, routines, records and progress keep exercise ids, so retiring an exercise = archive. Renaming doesn't touch routines/workouts that already copied the old name.
  - `lib/server/actions/admin/catalog.ts`: `listCatalog` (whole catalog; search and filters run in the browser), `saveCatalogExercise` (create / update, optional status in the same write, deletes a replaced image the editor uploaded), `setCatalogExerciseStatus`, `bulkUpdateCatalog`. Shared `adminAction` moved to `lib/server/admin/action.ts`; audit log gets `catalog.*` actions with `targetExerciseId`. Shapes, validation and flags in `lib/admin/catalog.ts` (+ tests): "needs fixes" = no English name, text not split by language, unknown or no muscles, no image.
  - Images: the browser resizes to a 1200 px WebP and uploads straight to Storage `preview/catalog/` (storage.rules: create only, `admin` claim, image < 5 MB; + rules test). Uploaded on save, so a cancelled edit leaves no file.
  - UI `/admin/catalog` (compact layout, prototype artboard "Каталог — компактний список"): search (name in either language or id), muscle / equipment (incl. "not set") filters, sort (name, recently changed, issues first), status `Tabs` with counts; 44 px table rows (md+) or two-line rows (phone), 50 at a time + "Show more". Editor beside the table (from 1440 px, sticky) or instead of it with a back button (narrower screens; the admin sidebar is a column from lg), `?id=` / `?id=new`; ↑/↓ on a row's name opens the next/previous exercise. Checkboxes (md+): click selects, Shift+click selects a range, the header box selects all shown (indeterminate when some), selection survives filter changes, Esc clears. Bulk bar: equipment at once, publish / archive with confirmation (disabled when nothing would change) → `bulkUpdateCatalog` (≤ 100 ids per call, one batch, client chunks bigger selections; missing ids stay selected). `ConfirmButton` moved to `components/admin/`.
  - Deploy: `firebase deploy --only storage` (catalog uploads). Firestore rules unchanged (`exercises` stays read-only for clients, admins included — rules test).
  - Checked with the local harness (fake catalog): list, filters and counts, edit and save, validation, new draft, archive, phone layout. Real Storage upload not run here.
- [x] 5.3 Overview (done 2026-12-16).
  - KPIs: users (+new this week), active in 7 days in two columns (opened the app from Auth / saved a workout), Premium (+ending this week), workouts in 7 days vs the week before, AI requests today (+errors).
  - Signups and workouts per day for 14 days as two charts, each with its own scale.
  - AI today: free and Premium requests, limit hits, errors; current limits; link to the AI page.
  - New users (5 newest: plan, workouts) and "Needs attention": AI errors today, subscriptions ending within 3 days, catalog exercises that need fixes.
  - `getOverview` reads only users (Auth `listUsers`) and workouts (collection-group `workoutHistory.startedAt`, field override in `firestore.indexes.json`); Premium, AI and the catalog reuse their sections' queries. Cache it in a daily `stats/admin` doc once Auth scans or workout reads get slow.
- [x] 5.4 AI and limits (done 2026-12-16): usage per day, invalid responses, top users by usage, limits that change without a deploy.
  - Step 1 done 2026-12-15 — collecting statistics: `withAiTry(idToken, type, run)` records every request in `aiStats/{UTC day}` (merge-`set` with `FieldValue.increment`, after the response via `after()`, failures only to Sentry): `ok` / `failed`, `byType.<routine|schedule|exercise|chat>.{ok, failed, limited, durationMs}`, `byPlan.<free|premium>`, `errors.<code>`, `limitHits.<NO_FREE_TRIES|AI_DAILY_LIMIT>`, `users.<uid>` (requests per user that day). Counts and uids only. Shape in `lib/domain/aiStats.ts` (+ tests); `aiStats` closed to clients (rules test). History starts with this deploy.
  - Step 2 done 2026-12-15 — `/admin/ai`: today's cards (requests, error rate, limit hits, average time), requests per day (stacked successful / failed, 7 / 14 / 30 days, tooltip, legend, table view), per-type table for 7 days, today's most active users (plan, Premium x / limit or free tries left, at-limit highlighted; a row opens the user card). `getAiStats` reads the last 30 `aiStats` docs + today's top 10 (`users` map) joined with Auth and user docs. Charts: Recharts with shared pieces in `components/shared/charts` (axis/grid style, tooltip, legend); series colours `--chart-ok` / `--chart-failed` in `globals.css`, checked with the dataviz palette validator (dark ok step is darker than the brand lime; colour-blind separation is in the warning band, so order, 2px gap, legend, tooltip and table carry it too). Shapes in `lib/admin/ai.ts` (+ tests).
  - Step 3 done 2026-12-16 — limits without a deploy: `config/ai` `{ freeTries, premiumDaily, updatedAt, updatedBy }` (closed to clients, rules test). `lib/config/aiLimits.ts`: defaults (5 / 50), bounds (free 0–50, Premium 1–1000/day), `parseAiLimits` (field by field over the defaults; + tests). `lib/server/ai/limits.ts`: `getAiLimits()` cached per server instance for 1 h (falls back to the last known / default limits if Firestore fails), `writeAiLimits` refreshes the saving instance at once. Used by the AI guard (Premium per day), `initUserDoc` (new accounts' free tries), "restore tries", and every admin "x / limit" (`useAdminAiLimits`). Form on `/admin/ai` (save only when changed and valid); `ai.limits` audit entries show "from → to". Free tries change only new accounts; the chat message cap (2000) stays in code (it also validates on the client).
- [x] 5.5 Admins and audit log (done 2026-12-15).
  - Admin list from the index (`account.role == "admin"`), checked against the claim in Auth (a mismatch is flagged); who granted the rights and when: `account.adminGrantedBy` (admin uid or `"script"`) and `account.adminSince`, written by the panel and by `pnpm admin:set` (older grants show "—"). Grant by email of an existing account; revoke with confirmation, not for your own account.
  - Revoking now also revokes the user's refresh tokens (`setAdminRights` in `lib/server/admin/access.ts`, shared with the Users card; `admin:set --revoke` does the same): before, a token minted earlier kept `admin: true` for up to an hour.
  - Audit log `adminLog`: every entry now stores `type` (the action's group: subscription / ai / access / account / catalog). `listAdminLog` filters by type, admin and user (email or uid, also a deleted user's) — equality filters with `createdAt desc`, one composite index each (`firestore.indexes.json`), merged by Firestore when combined; 50 per page, "Show more". Entries are shown in words with emails for admins/users and names for exercises (`useLogText`). Entries written before `type` existed only appear with no type filter.
  - `lib/admin/admins.ts` (+ tests), `lib/server/actions/admin/admins.ts`, `components/admin/admins/*`, `hooks/admin/useAdminAdmins.ts`; Users-card actions now also refresh the admin list and the log.
  - Deploy: `firebase deploy --only firestore:indexes`.
  - Checked with the local harness (fake data): list, grant, revoke with confirmation, log text, type / user filters, invalid user input, phone layout.
- [ ] 5.6 Subscriptions. Manual part done 2026-12-15; payments part after 4.1: webhook event log, failed payments, refunds.
  - `/admin/subscriptions`: counters (active Premium, ending within 7 days, granted by hand this month — from the audit log, ended in the last 30 days), search, tabs Active (incl. ending soon) / Ending soon / Ended / All with counts, rows with source + reason, end date and state; a row opens the user's card (`/admin/users?q=<email>&uid=…`, the users page now takes `?q=`). Grant form by email (period, reason; extends an active subscription like the card; "no account with this email" is its own message).
  - `listSubscriptions` loads everyone with a plan (`subscribed.plan in [...]`) at once — fine for manual grants; page it like the users list once payments bring many subscribers. `grantPremiumByEmail` and the card's `grantPremium` share `grantPremiumTo` (`lib/server/admin/premium.ts`). Shapes and states in `lib/admin/subscriptions.ts` (+ tests); periods and reasons shared with the user card.
  - No start date column yet: `subscribed` has no `startedAt`; add it with payments (4.1).
- [x] 5.7 e2e (done 2026-12-16, `tests/e2e/admin.spec.ts`): the seed adds an admin (custom claim) and a free account; a non-admin gets the "no access" screen; admin server actions replayed with a non-admin or invalid token answer FORBIDDEN / INVALID_SESSION and return no data; the overview opens for an admin; Premium granted on the Subscriptions page reaches the user (the Premium banner disappears).

## Target structure (FSD-lite)

Why not full FSD: the project is ~14k lines with a single developer, FSD's `app`/`pages` layers clash with Next.js App Router folders, and `entities`/`features`/`widgets` boundaries would be fuzzy here. FSD-lite keeps the useful parts — grouping by domain, a public API per feature, one-way dependencies — without the extra layers. Revisit full FSD if the team grows to 3+ developers or code must be shared with another app (admin panel, React Native).

```
app/                      # Next.js routing only (thin page.tsx / layout.tsx)
features/
  routines/
    api/                  # reads (services) + writes (mutations)
    model/                # types, zod schemas, query keys
    hooks/                # useRoutines, useCreateRoutine
    components/           # RoutineCard, routine modals
    index.ts              # public API of the feature
  workouts/
  exercises/
  schedule/
  progress/
  history/
  ai/
  auth/
  subscription/
shared/
  ui/                     # Button, Tabs, Loader, form controls
  lib/                    # firebase client, utils, result type, i18n helpers
  config/
server/                   # Admin SDK, server actions, AI guard ("server-only")
```

Dependency rules: `app` → `features` → `shared`; `server` → `shared`; features talk to each other only via `index.ts`.

Decided against (for now): **fp-ts** (in maintenance, superseded by Effect) and **Effect** (no complex async orchestration in the app; TanStack Query + zod + a small `Result<T, E>` type cover the needs). Reconsider Effect only for a dedicated backend (payment webhooks, queues, background sync).

## Order

1. Stage 1 first (half a day), alongside the start of Stage 0.
2. Stage 0 — in the order given above; must be done before launching payments (4.1).
3. Stage 2 — tests, e2e and CI as a safety net.
4. Stage 3 — right after Stage 2, while there are no users and breaking changes are free.
   Current order (2026-12-09): 3.12, 3.13 done; 3.14 stub in place; its sections are Stage 5. 3.11 stays deferred — the landing and admin fit the current structure via route groups.
5. Stage 4 — after stabilization.
6. Stage 5 — admin panel, alongside Stage 4; 5.1 (manual Premium) is useful before payments (4.1).
