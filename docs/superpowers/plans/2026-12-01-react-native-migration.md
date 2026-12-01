# React Native (Android) Migration Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Venn as an Android app built with Expo (React Native), at feature parity with today's web app, from the same repo and the same Supabase database, without breaking or pausing the web app at any step.

**Architecture:** The repo becomes a pnpm + Turborepo monorepo: `apps/web` (the current Next.js app, moved unchanged), `apps/mobile` (new Expo app), `packages/shared` (types, validation, Supabase query + mapping functions, routing decision), and `supabase/` at the root as the single schema owner. Query logic now inside `server/*` moves into `packages/shared` as functions that take a Supabase client as an argument; web's `server/*` become thin wrappers that pass the cookie-bound server client, and mobile passes its own client. The one flow that needs the service role from a device — anonymous onboarding and its claim — moves behind a Supabase Edge Function. No table or RPC changes are needed for parity.

**Tech Stack:** pnpm workspaces, Turborepo, Next.js 16.4.6 (unchanged), Expo (latest stable SDK at execution time) + Expo Router + NativeWind, `@supabase/supabase-js` 2.x, `expo-secure-store`, `@react-native-google-signin/google-signin`, TanStack Query, Sentry React Native, Vitest (shared), jest-expo + React Native Testing Library (mobile), Maestro (Android E2E), Deno test (Edge Function), EAS Build/Submit.

**Spec:** No separate spec doc. Decisions taken in the 2026-12-01 planning conversation, restated here so this plan stands alone:
1. Stack: Expo React Native for Android (iOS later from the same code); Supabase/Postgres stays the backend.
2. Same repo, converted to a monorepo; `supabase/` stays at the root as the single schema and migration history.
3. pnpm, not npm — Next 16 pins React 19.3 and Expo pins its own React; pnpm keeps them isolated.
4. The web app moves into `apps/web` in its own change, verified green, before any mobile work.
5. Parity first (onboarding, sign-in, matches, match detail + say hi, profile/answers/edit, settings, legal). Payments, chat, notifications, verification, report/block are new features and get their own plans (Phase 6).
6. Google Play billing policy for the ₹99 unlock must be checked before payments are designed.

## Global Constraints

- Node: `.nvmrc` value (`22`); `engines.node` stays `>=22 <27`.
- No schema contraction during this plan: no dropped tables, columns, grants or RPCs. `onboarding_sessions` and `claim_onboarding_session` stay as they are and keep serving web.
- `SUPABASE_SERVICE_ROLE_KEY` never ships in the mobile app or `packages/shared`. Only `apps/web/lib/supabase/admin.ts` and Edge Function env may read it.
- A mobile session token is only ever sent to the Edge Function, never to PostgREST.
- Locked matches: the mobile app renders only what `get_match_list` / `get_match_detail` return; it never queries `profiles` for another user directly.
- Fail closed on entitlement: any error from `has_entitlement` means "not unlocked" (same as `apps/web/server/matches/list.ts`).
- Route paths stay identical across platforms: `/onboarding`, `/onboarding/chat`, `/signin`, `/verify`, `/finding`, `/matches`, `/matches/[id]`, `/chats`, `/profile`, `/profile/edit`, `/profile/answers`, `/profile/answers/[key]`, `/privacy`, `/terms`, `/contact`, `/unlock`.
- Design tokens are the values in `app/globals.css` `@theme` (colors, radii, shadows, `--ease-venn`, gutters 20px / 28px); fonts Space Grotesk (display), Hanken Grotesk (UI), Space Mono (mono).
- Android package id: `site.vennflat.app`. Deep-link scheme: `venn`.

## Review Focus

1. **Session token lost mid-onboarding** (app data cleared, reinstall): the chat restarts from question 1 with no crash, and a later sign-in with no token routes to `/onboarding`, not to a broken claim. Test: Task 4 `claim without token returns no_session`; Task 6 `decides onboarding when token missing`.
2. **Claiming an expired or someone else's session:** the claim returns `unclaimable`, the token is kept on the device (the same rule as web's cookie), and the user lands back in onboarding. Test: Task 4 `claim of already-claimed session is unclaimable`.
3. **Auth refresh across background/offline:** a session that expired while the app was backgrounded refreshes on resume. Offline shows a retry state, not a blank screen or a sign-out. Test: Task 5 `starts and stops auto refresh with AppState`.
4. **Android keyboard covering the chat composer and OTP field:** the composer stays above the keyboard on a 360×640 emulator. Test: Task 9 Maestro `keyboard.yaml`.
5. **Hardware back button against stage guards:** back from `/matches` never re-enters `/onboarding/chat`, and back from `/signin` during onboarding returns to the chat, not the app. Test: Task 9 Maestro `back-navigation.yaml`.

---

## File Structure (end state)

```
delta/
├─ apps/
│  ├─ web/                     ← everything web-only moved here verbatim (app/, components/, server/, lib/supabase/, content/, public/, proxy.ts, instrumentation*.ts, sentry.*.ts, next.config.ts, eslint.config.mjs, tsconfig.json, vercel.json, .vercelignore, .env.example)
│  └─ mobile/
│     ├─ app/                  ← Expo Router tree, same paths as web
│     ├─ components/           ← RN ports of components/*
│     ├─ lib/supabase.ts       ← createMobileClient()
│     ├─ lib/onboarding.ts     ← Edge Function client + SecureStore token
│     ├─ lib/position.ts       ← useStageGuard()
│     ├─ theme/                ← NativeWind config fed from packages/shared tokens
│     ├─ e2e/                  ← Maestro flows
│     ├─ app.config.ts, eas.json, package.json, tsconfig.json
├─ packages/
│  └─ shared/
│     ├─ src/db.ts             ← VennClient type
│     ├─ src/database.types.ts ← generated (moved from lib/)
│     ├─ src/answers.ts, flat.ts, gender.ts, geo.ts, types.ts, site.ts  ← moved from lib/
│     ├─ src/tokens.ts         ← design tokens
│     ├─ src/position.ts       ← decidePosition()
│     ├─ src/data/matches.ts, profile.ts, onboarding.ts, chats.ts
│     ├─ test/*.test.ts        ← Vitest
│     └─ package.json, tsconfig.json, vitest.config.ts
├─ supabase/
│  ├─ functions/onboarding/index.ts   ← new Edge Function
│  ├─ functions/onboarding/test.ts
│  └─ (migrations, tests, seed unchanged)
├─ docs/
├─ package.json  (workspace root, scripts delegate to turbo)
├─ pnpm-workspace.yaml
└─ turbo.json
```

Web-only `lib/` files stay in `apps/web/lib/`: `cn.ts`, `env.ts`, `legal.ts` (reads `content/legal` from disk), `useKeyboardInset.ts`, `supabase/*`.

---

## Phase 1 — Monorepo, web moved, nothing else changes

### Task 1: Convert to pnpm + Turborepo with the web app in `apps/web`

**Files:**
- Move: all web-only paths listed above → `apps/web/` (`git mv`, so history follows)
- Create: `pnpm-workspace.yaml`, `turbo.json`, root `package.json`
- Modify: `apps/web/package.json` (name `@venn/web`), `apps/web/next.config.ts` (`turbopack.root`), `.github/workflows/ci.yml`, `.gitignore`
- Delete: `package-lock.json`, `tsconfig.tsbuildinfo`

**Interfaces:**
- Produces: root scripts `pnpm build|lint|typecheck` (turbo fan-out), `pnpm --filter @venn/web dev`; root keeps `db:*` scripts unchanged (they act on `supabase/` at the root).

- [ ] **Step 1: Record the baseline.** Run `npm run typecheck && npm run lint && npm run build` on `development`. Expected: all pass. Save the build route table output to compare against.
- [ ] **Step 2: Branch** `chore/monorepo` from `development`. Merge or close other open branches first: once Vercel's Root Directory changes, preview builds of branches still on the old layout fail.
- [ ] **Step 3: `git mv` the web paths into `apps/web/`.** `supabase/`, `docs/`, `design_elements/`, `.github/`, `.trail/`, `AGENTS.md`, `README.md`, `.nvmrc` stay at the root.
- [ ] **Step 4: Write workspace files.** `pnpm-workspace.yaml`: `packages: ["apps/*", "packages/*"]`. `turbo.json` tasks: `build` (dependsOn `^build`, outputs `.next/**` excluding `.next/cache/**`), `lint`, `typecheck` (dependsOn `^typecheck`), `test`, `dev` (persistent, no cache). Root `package.json`: `"packageManager": "pnpm@<latest 10.x>"`, `private: true`, `turbo` devDependency, `supabase` devDependency moved here, `db:*` scripts moved here verbatim.
- [ ] **Step 5: Fix `turbopack.root`** in `apps/web/next.config.ts` to the monorepo root (`path.join(__dirname, "../..")`) so Turbopack resolves hoisted workspace packages. Update the comment to say why.
- [ ] **Step 6: Install.** `pnpm import` (to carry over the lockfile's resolved versions), then `pnpm install`, then delete `package-lock.json`.
- [ ] **Step 7: Verify parity.** Run `pnpm typecheck && pnpm lint && pnpm build`. Expected: all pass, with the same route table as Step 1.
- [ ] **Step 8: Verify the database scripts.** Run `pnpm db:reset && pnpm db:test`. Expected: the pgTAP suites `rls_test.sql` and `profile_editing_test.sql` pass.
- [ ] **Step 9: Update CI.** In `ci.yml`, add `pnpm/action-setup`, use `cache: pnpm`, `pnpm install --frozen-lockfile`, and `pnpm typecheck|lint|build`. Keep the env placeholders.
- [ ] **Step 10: Update Vercel at merge time.** In the project settings, set Root Directory to `apps/web`, keep "Include files outside root directory" on, and set Ignored Build Step to `npx turbo-ignore @venn/web`. **Rollback:** revert the merge commit and set Root Directory back to `.`. Nothing in the database is touched.
- [ ] **Step 11: Check the preview deploy.** Expected: the preview deploy of `chore/monorepo` renders `/`, `/onboarding`, `/signin`, `/matches`, and Sentry still receives a test error.
- [ ] **Step 12: Commit** `chore: convert to pnpm/turbo monorepo with web in apps/web`.

---

## Phase 2 — Shared core

### Task 2: `packages/shared` with types, validation and design tokens

**Files:**
- Create: `packages/shared/package.json` (`@venn/shared`, `"type": "module"`, `exports` pointing at `src/*.ts` — source export; both Metro and Turbopack transpile it), `tsconfig.json`, `vitest.config.ts`, `src/index.ts`, `src/db.ts`, `src/tokens.ts`
- Move: `apps/web/lib/{answers,flat,gender,geo,types,site,database.types}.ts` → `packages/shared/src/`
- Modify: every web import of those files to `@venn/shared` (`trail grep` / `codegraph` each symbol first); `apps/web/next.config.ts` `transpilePackages: ["@venn/shared"]`; root `package.json` script `db:types` = `supabase gen types typescript --local > packages/shared/src/database.types.ts`
- Test: `packages/shared/test/answers.test.ts`, `test/tokens.test.ts`

**Interfaces:**
- Produces: `type VennClient = SupabaseClient<Database>`; every symbol now exported from `lib/answers.ts`, `lib/types.ts`, etc., with unchanged names; `tokens: { color: Record<"blue"|"violet"|"indigo"|"ink"|"slate"|"mist"|"canvas"|"paper"|"match"|"matchBg"|"friction"|"frictionBg"|"danger", string>; radius: {pill:50, card:20, row:16, field:14, sheet:24}; spacing: {gutter:20, gutterOnboarding:28}; ease: [0.2,0.8,0.2,1] }`.

- [ ] **Step 1: Write the failing tests.**
  - `answers.test.ts`: `validateAnswer` accepts and rejects one value per `AnswerKind`, and `describeAnswer` formats a budget range.
  - `tokens.test.ts`: parses `apps/web/app/globals.css`. For every `--color-*` and `--radius-*` in the `@theme` block, asserts it equals the matching `tokens` entry. This parity test is what lets the CSS and the TS tokens coexist without drifting.
- [ ] **Step 2: Run** `pnpm --filter @venn/shared test`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement** `src/db.ts`, `src/tokens.ts` and `src/index.ts`, then do the moves and rewrite the imports.
- [ ] **Step 4: Run** `pnpm --filter @venn/shared test && pnpm typecheck && pnpm build`. Expected: PASS.
- [ ] **Step 5: Commit** `refactor: extract @venn/shared (types, validation, tokens)`.

### Task 3: Shared data functions; web `server/*` become wrappers

**Files:**
- Create: `packages/shared/src/data/{matches,profile,onboarding,chats}.ts`, `src/position.ts`
- Modify: `apps/web/server/matches/{list,detail}.ts`, `server/profile/{answers,edit,summary}.ts`, `server/onboarding/questions.ts`, `server/chats/threads.ts`, `server/auth/guards.ts`
- Test: `packages/shared/test/{matches,position,onboarding}.test.ts`

**Interfaces:**
- Consumes: `VennClient` (Task 2).
- Produces (each one is the body of today's server function, with the client passed in. Result types `MatchDetailResult`, `SayHiResult`, `MyAnswer`, `SaveAnswerResult`, `EditableProfile`, `UpdateProfileResult`, `ProfileSummary`, `ChatThread`, `ClaimOutcome`, `OnboardingSession` move to `@venn/shared` with unchanged names, and the web modules re-export them):
  - `fetchMatchList(db: VennClient): Promise<MatchListItem[]>`
  - `fetchHasEntitlement(db: VennClient, userId: string, kind: "unlock_all"): Promise<boolean>` (fails closed)
  - `fetchMatchDetail(db: VennClient, candidateId: string): Promise<MatchDetailResult>`
  - `sendInterest(db: VennClient, candidateId: string): Promise<SayHiResult>`
  - `fetchMyAnswers(db: VennClient, userId: string): Promise<MyAnswer[]>`
  - `saveMyAnswer(db: VennClient, key: string, value: AnswerValue): Promise<SaveAnswerResult>`
  - `fetchEditableProfile(db: VennClient, userId: string): Promise<EditableProfile | null>`
  - `updateProfile(db: VennClient, userId: string, input: UpdateProfileInput): Promise<UpdateProfileResult>` (`UpdateProfileInput` = the inline input type of today's `server/profile/edit.ts:85`, now named)
  - `fetchProfileSummary(db: VennClient, userId: string): Promise<ProfileSummary | null>`
  - `fetchQuestions(db: VennClient): Promise<Question[]>`
  - `questionsForRole(questions, role)` (moved unchanged)
  - `fetchThreads(db: VennClient): Promise<ChatThread[]>`
  - `fetchHasUnreadChats(db: VennClient): Promise<boolean>`
  - `toTags(value: unknown): ReasonTag[]`
  - `decidePosition(input: { signedIn: boolean; profileStatus: string | null; answered: number; totalQuestions: number }): Position`, where `Stage`/`Position` move here. The rules and comments are copied from `resolvePosition` in `server/auth/guards.ts:55`, with the same paths.
- Web wrappers keep their current exported names and signatures, so no page changes. Example: `getMatchList = async () => fetchMatchList(await createClient())`. They also keep `cache()`, `"server-only"` and cookie logic. `resolvePosition` gathers its inputs, then calls `decidePosition`.

- [ ] **Step 1: Write the failing tests.**
  - `toTags` drops entries that are missing `key` or `label` and maps a missing `icon` to null.
  - `decidePosition` covers each of the 5 rules: signed in + status `active` → `{app,"/matches"}`; signed in + `onboarding` + 0 answered → `{onboarding,"/onboarding"}`; signed in + `onboarding` + 3 answered → `{onboarding,"/onboarding/chat"}`; signed out + all answered → `{signin,"/signin"}`; signed out + 0 → `{onboarding,"/onboarding"}`.
  - `decidePosition` with `profileStatus: null` and signed in → onboarding, never app (the fail-safe direction).
  - `fetchHasEntitlement` with a stub client whose `rpc` resolves `{error:{message:"x"}}` → `false`.
- [ ] **Step 2: Run** `pnpm --filter @venn/shared test`. Expected: FAIL.
- [ ] **Step 3: Move the bodies** into the shared functions and rewrite the web modules as wrappers. Run `trail callers <symbol> --depth all` on each moved symbol first.
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm build`. Expected: PASS.
- [ ] **Step 5: Smoke-test web against local Supabase** (`pnpm db:reset`, seed demo users). Sign in as a demo user, then load `/matches`, a locked and an unlocked `/matches/[id]`, and `/profile/answers`, saving one answer. Expected: identical to `development`.
- [ ] **Step 6: Commit** `refactor: move Supabase queries to @venn/shared, web server/* as wrappers`.

---

## Phase 3 — Mobile-safe anonymous onboarding

### Task 4: `onboarding` Edge Function

Web keeps its cookie flow untouched. Mobile can't hold an httpOnly cookie, so the Edge Function issues the session id in the response body. The app stores it in `expo-secure-store` and sends it back as `x-venn-session`. The security model is the same as the cookie: an unguessable v4 uuid that only the service role can resolve.

**Files:**
- Create: `supabase/functions/onboarding/index.ts`, `supabase/functions/onboarding/test.ts`
- Modify: `supabase/config.toml` (`[functions.onboarding] verify_jwt = false`, because anonymous callers have no JWT; the function checks one itself on `claim`)

**Interfaces:**
- Produces: `POST /functions/v1/onboarding`. The body is `{ op, ... }` and the response is JSON. `OnboardingSession` is the shape from `apps/web/server/onboarding/session.ts`, with the row mapper moved to `@venn/shared` as `rowToSession`.
  - `{op:"ensure"}` → `{ token: string, session: OnboardingSession }`. Rate limit: `consume_rate_limit("onboarding:"+sha256(ip).slice(0,32), 10, '1 hour')`; returns 429 `{error:"rate_limited"}` when over.
  - `{op:"get"}` + header → `{ session: OnboardingSession | null }`. Expired or unknown → `null`.
  - `{op:"save_answer", key, value}` → `{ session }`. Validated with `validateAnswer` from `@venn/shared`; returns 400 on an invalid value.
  - `{op:"set_role", role}`, `{op:"set_flat", draft}` → `{ session }`.
  - `{op:"claim"}` + header + `Authorization: Bearer <user JWT>` → `ClaimOutcome` (same union as web). The user id comes **only** from `auth.getUser(jwt)`. Never read it from the body.

- [ ] **Step 1: Write the failing Deno tests** against `supabase functions serve` + the local DB:
  - `ensure creates a session and returns a token`
  - `get with unknown token returns null`
  - `save_answer rejects an invalid value with 400`
  - `ensure is rate limited after 10 calls from one ip`
  - `claim without token returns no_session`
  - `claim without a JWT returns 401`
  - `claim moves answers to the user and returns ok`
  - `claim of already-claimed session is unclaimable`
  - `claim ignores a user_id in the body`
- [ ] **Step 2: Run** `deno test --allow-net --allow-env supabase/functions/onboarding/test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Create the service-role client from the function env and import `validateAnswer` and `rowToSession` from `@venn/shared` (through an `npm:`/import-map entry pointing at the workspace source).
- [ ] **Step 4: Run** the tests. Expected: all PASS. Then run `pnpm db:test` to confirm the pgTAP suites are still green, since the schema is unchanged.
- [ ] **Step 5: Deploy** the function to production and run the `get` op once with a random token. Expected: `{session:null}`. **Rollback:** `supabase functions delete onboarding`. Web doesn't use it.
- [ ] **Step 6: Commit** `feat: onboarding edge function for token-based anonymous sessions`.

---

## Phase 4 — Expo app at parity

### Task 5: Expo scaffold, Supabase client, theme

**Files:**
- Create: `apps/mobile/` via `pnpm create expo-app apps/mobile --template tabs`, then trim the template. Add `app.config.ts` (`android.package: "site.vennflat.app"`, `scheme: "venn"`, adaptive icon from `apps/web/app/icon.svg`), `eas.json` (profiles `development`, `preview`: internal APK, `production`: AAB), `lib/supabase.ts`, `theme/tailwind` config, `babel`/`metro` config for NativeWind, `.env.example` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SENTRY_DSN`)
- Test: `apps/mobile/lib/__tests__/supabase.test.ts`

**Interfaces:**
- Produces: `createMobileClient(): VennClient`, a singleton with `auth: { storage: SecureStore adapter (values over 2KB chunked), autoRefreshToken: true, persistSession: true, detectSessionInUrl: false }`. `registerAuthRefresh(): () => void` wires `AppState` change events to `supabase.auth.startAutoRefresh()`/`stopAutoRefresh()`.
- Theme: NativeWind's Tailwind config reads `tokens` from `@venn/shared`, so class names match web (`bg-canvas`, `text-ink`, `rounded-card`, `px-gutter`). Fonts load with `expo-font` (`@expo-google-fonts/space-grotesk`, `hanken-grotesk`, `space-mono`).

- [ ] **Step 1: Write the failing test** `starts and stops auto refresh with AppState`: mock `AppState`, emit `active` → `startAutoRefresh` called; emit `background` → `stopAutoRefresh` called.
- [ ] **Step 2: Run** `pnpm --filter @venn/mobile test`. Expected: FAIL.
- [ ] **Step 3: Implement** `lib/supabase.ts` and the theme. Check that the NativeWind release supports a JS config fed by `tokens`; if it requires Tailwind 4 CSS `@theme`, generate that CSS from `tokens` with a 10-line script in `apps/mobile/theme/` instead. Either way `tokens.ts` stays the single source.
- [ ] **Step 4: Run** the test, then `pnpm --filter @venn/mobile exec expo start --android` on an emulator. Expected: PASS, and a themed placeholder screen in Space Grotesk on `#f2f3f7`.
- [ ] **Step 5: Add Sentry** with `@sentry/react-native` and the Expo plugin, in project `vennflat/venn-mobile`. Turn off Session Replay and IP collection, to match the web Sentry decisions.
- [ ] **Step 6: Commit** `feat(mobile): expo scaffold, supabase client, theme`.

### Task 6: Stage guard and navigation shell

**Files:**
- Create: `apps/mobile/app/_layout.tsx`, `app/(tabs)/_layout.tsx` (Matches, Chats, Profile), `app/(stack)/_layout.tsx`, `lib/position.ts`, `lib/onboarding.ts`
- Test: `apps/mobile/lib/__tests__/position.test.ts`

**Interfaces:**
- Consumes: `decidePosition`, `fetchQuestions` (Task 3); Edge Function ops (Task 4).
- Produces:
  - `onboardingApi`: `{ ensure(): Promise<OnboardingSession>, get(): Promise<OnboardingSession|null>, saveAnswer(key, value), setRole(role), setFlat(draft), claim(): Promise<ClaimOutcome>, clearToken(): Promise<void> }`. The token key in SecureStore is `venn_onboarding`.
  - `usePosition(): { position: Position | null; refresh(): Promise<void> }`
  - `useStageGuard(here: Stage)`: redirects with `router.replace(position.path)`. Uses replace, not push, so the back stack never holds a screen from another stage (Review Focus 5).

- [ ] **Step 1: Write the failing tests.**
  - `decides onboarding when token missing`: signed in, profile status `onboarding`, `get()` returns null → `/onboarding`.
  - Signed in + `active` → `/matches` without calling `onboardingApi.get` (finished users never read the session).
  - A Supabase read error on `profiles` → onboarding, never the app.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement.** **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** `feat(mobile): stage guard and navigation shell`.

### Task 7: Component kit port

**Files:**
- Create: `apps/mobile/components/` RN versions of `Avatar, BgBlobs, BottomSheet, Button, ChatBubble, ChatComposer, FindingScreen, ListRow, MatchCard, MatchPill, ProgressBar, QuickReplyChips, RangeSlider, ScaleSlider, ScreenSkeleton, SubpageHeader, Tag, TypingIndicator, VennMark` with the same names and props as web, minus DOM-only props. `TabBar` is replaced by the Expo Router tabs. `PhoneFrame` and `DocSection` are web-only and not ported. Use `react-native-svg` for `VennMark`/`BgBlobs`, `@gorhom/bottom-sheet` for `BottomSheet`, `@react-native-community/slider` or a Reanimated slider for the two sliders.
- Create: `apps/mobile/app/kit.tsx`, a dev-only screen (mirrors web `/kit`) that renders every component.
- Test: `components/__tests__/{RangeSlider,ScaleSlider,QuickReplyChips,MatchCard}.test.tsx`

- [ ] **Step 1: Write the failing tests.**
  - `RangeSlider` never emits min > max.
  - `QuickReplyChips` calls `onSelect` with the chip value and honours `multi` with `MAX_AREAS` (3).
  - `MatchCard` with `isLocked: true` renders no `displayName` and shows the lock affordance.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement** against `design_elements/Style-guide.dc.html` and the web components. **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Visually check** `/kit` on the emulator against web `/kit` at 390px width. Expected: tokens, radii and fonts match.
- [ ] **Step 6: Commit** `feat(mobile): component kit`.

### Task 8: Screens at parity

Each screen uses the shared fetchers from Task 3 through TanStack Query. Query keys: `["matches"]`, `["match", id]`, `["profileSummary"]`, `["myAnswers"]`, `["editableProfile"]`, `["questions"]`. Mutations invalidate the matching key. Each screen calls `useStageGuard` with the same stage as its web page's `requireStage`.

**Files (screen → web source to mirror):**
- `app/index.tsx` → `app/(app)/page.tsx` (front door, redirects by position)
- `app/onboarding/index.tsx`, `app/onboarding/chat.tsx` → `components/chat/{ChatFlow,AnswerInput,FlatDetailsForm,LocationPicker}.tsx` + `onboarding/chat/actions.ts`. `submitAnswer` → `onboardingApi.saveAnswer`. `finishOnboarding` → route to `/signin`. `startOver` → `onboardingApi.clearToken` + `ensure`. Location uses `expo-location` with the `ACCESS_COARSE_LOCATION` permission and `haversineKm` from shared.
- `app/signin.tsx`, `app/verify.tsx` → email OTP via `supabase.auth.signInWithOtp({ email, options:{ shouldCreateUser:true } })` + `verifyOtp({ email, token, type:"email" })`. Google via `GoogleSignin.signIn()` → `supabase.auth.signInWithIdToken({ provider:"google", token: idToken })`. The pending email lives in component state, not a cookie. After auth succeeds: `onboardingApi.claim()`, then on `ok` → `/finding`, on `no_session`/`unclaimable` → `/onboarding`.
- `app/finding.tsx` → `app/(app)/finding/page.tsx`
- `app/(tabs)/matches.tsx`, `app/(stack)/matches/[id].tsx` → `fetchMatchList`, `fetchHasEntitlement`, `fetchMatchDetail`, `sendInterest`. The profile nudge dismissal is kept in SecureStore under `venn_profile_nudge_dismissed`.
- `app/(tabs)/chats.tsx`, `app/unlock.tsx`: the same placeholders as web, with the same copy.
- `app/(tabs)/profile.tsx`, `app/(stack)/profile/{edit,answers/index,answers/[key]}.tsx` → shared profile fetchers + `components/profile/*`.
- `app/(stack)/{privacy,terms,contact}.tsx`: legal markdown from `apps/web/content/legal`, bundled at build time with a Metro raw-text transformer and rendered with `react-native-markdown-display`.
- Modify: `supabase/config.toml` + the production auth settings to add the redirect `venn://auth/callback` and the Android OAuth client id (Google Cloud console: SHA-1 from the EAS credentials).

- [ ] **Step 1: Write the failing screen tests** (RNTL with a mocked `VennClient`):
  - `matches screen shows top 2 unlocked and locks the rest` using rows from `supabase/seed.sql` demo users.
  - `say hi disables after success`.
  - `answer editor rejects an out-of-range budget` (uses `validateAnswer`).
  - `verify routes to /onboarding when claim returns unclaimable`.
- [ ] **Step 2: Run.** Expected: FAIL. **Step 3: Implement** screen by screen, one commit each. **Step 4: Run.** Expected: PASS.
- [ ] **Step 5: Commit** per screen, e.g. `feat(mobile): matches list`.

### Task 9: Android E2E and keyboard/back behaviour

**Files:**
- Create: `apps/mobile/e2e/{onboarding-to-matches,back-navigation,keyboard}.yaml` (Maestro), and `.github/workflows/mobile.yml` (path-filtered on `apps/mobile/**`, `packages/shared/**`: typecheck, lint, jest; Maestro runs locally and in EAS workflows, not on every PR).
- Modify: `apps/mobile/app.config.ts` `android.softwareKeyboardLayoutMode: "resize"`.

- [ ] **Step 1: Write the flows.**
  - `onboarding-to-matches`: fresh install → answer all questions → email OTP with a local Inbucket code → `/finding` → `/matches` shows ≥1 card.
  - `back-navigation`: from `/matches`, press back → app goes to background (it doesn't open the chat). During onboarding, `/signin` + back → `/onboarding/chat`.
  - `keyboard`: on a 360×640 emulator, focus the chat composer → composer and send button visible. Focus the OTP field → field visible.
- [ ] **Step 2: Run** `maestro test apps/mobile/e2e` against a `development` build connected to local Supabase. Expected: all pass. Fix and re-run until green.
- [ ] **Step 3: Commit** `test(mobile): maestro e2e for onboarding, back, keyboard`.

---

## Phase 5 — Release

### Task 10: Play Store internal → production

- [ ] **Step 1:** Create the Play Console app `site.vennflat.app`. Let EAS manage the upload key with Play App Signing on.
- [ ] **Step 2:** `eas build -p android --profile production` → AAB. `eas submit -p android --track internal`.
- [ ] **Step 3:** Fill in Data safety, matching ARCHITECTURE.md §1.2: email, approximate location, answers, crash logs via Sentry; account deletion link required. Add the content rating, the privacy policy URL (web `/privacy`), and the target audience (18+).
- [ ] **Step 4:** Internal testing with ≥5 testers for 1 week. Exit criteria: Sentry crash-free sessions ≥99.5%, no P1 bugs, and Task 9 flows pass on a physical low-end device (Android 10, 3GB RAM).
- [ ] **Step 5:** Set up EAS Update channels per build profile and a runtime-version policy of `appVersion`. Document in `docs/DEPLOYMENT.md`: hotfix = `eas update --channel production`; native change = new build. **Rollback:** `eas update:republish` the previous update, or halt the staged rollout in the Play Console.
- [ ] **Step 6:** Production staged rollout: 10% → 50% → 100% over 1 week, gated on crash-free sessions ≥99.5%.

---

## Phase 6 — New features (each gets its own design + plan; web and mobile together)

These aren't ports: neither platform has them yet. Each one changes the schema and the product, so each starts with `superpowers:brainstorming`, then its own plan. In every one, the backend is built once in Supabase (RPC, Edge Function, migration with pgTAP test) and the client code goes into `@venn/shared/data/*`, used by both apps.

| Feature | Blocking decision before design | Native pieces |
|---|---|---|
| ₹99 unlock (F7) | **Google Play billing:** Play Billing vs. user-choice billing alongside Razorpay UPI. This decides fee, flow and webhook design. | `react-native-razorpay` or Play Billing library |
| Interests → match → realtime chat (F8, F9) | Message retention, moderation | Supabase Realtime channel per match, `FlatList` inverted |
| Notifications (F10) | Which events push, and quiet hours | `expo-notifications` + FCM; device token table |
| Verification (F12) | Selfie provider (manual review vs. vendor) | `expo-camera`; web `Permissions-Policy` `camera=(self)` |
| Report/block (F13) | 24h review SLA ownership | none |

---

## Estimate

| Phase | One developer | Two developers |
|---|---|---|
| 1 Monorepo | 2–3 days | 2–3 days |
| 2 Shared core | 1 week | 1 week |
| 3 Edge Function | 3–4 days | in parallel with 2 |
| 4 Expo parity | 4–5 weeks | 3 weeks |
| 5 Release | 1–2 weeks (includes 1 week of internal testing) | 1–2 weeks |
| **Parity on Play Store** | **~8–9 weeks** | **~6 weeks** |
| 6 New features | +6–8 weeks | +4 weeks |
