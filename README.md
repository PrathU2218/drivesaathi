# DriveSaathi

**Get your driving licence without getting lost.**

DriveSaathi is an independent hackathon prototype exploring how to make the
first-time driving-licence process easier to understand and complete. It is
**not affiliated with or endorsed by Government of India, Parivahan, Sarathi,
NIC, or any RTO.** All data is synthetic, all payments and appointments are
simulated, and no government system is contacted.

---

## The problem

Public UX research on the Parivahan/Sarathi journey points to information
overload, unclear calls-to-action, inconsistent navigation, weak error
messaging, and confusing payment flows. The underlying issue isn't visual —
it's that first-time applicants can't tell which process applies to them,
what to prepare, or what happens next.

DriveSaathi's redesign turns

**Search → Read → Interpret → Navigate → Guess**

into

**Tell us your goal → Answer simple questions → Get your personalized journey
→ Complete one step at a time → Track progress.**

## Target user

**Aarav, 21** — a first-time applicant on a budget Android phone, moderate
digital literacy, sometimes-slow internet, comfortable in Hindi and basic
English, unsure of government terminology. Every screen is designed to
answer: *Where am I? Why am I here? What do I need to do? What happens
next?*

## Scope

Only the **first-time driving licence** journey is fully implemented:
service selection → vehicle → location → age → eligibility → personalized
journey → documents → application → review → payment → appointment →
confirmation → tracking → help. Renewal and replacement are shown as
"Coming soon" and are not implemented.

---

## Tech stack

- Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4
- Lucide icons · Zod validation
- Vitest for unit/integration tests
- No external UI/animation dependencies beyond what's listed in `package.json`

## Architecture

```
src/
  app/                 Routes (pages) and API route handlers (app/api/*)
  components/
    ui/                Button, Card, ProgressBar, Spinner, StatusBanner…
    layout/             Header, Footer, Logo, LanguageSwitch, AccessibilityMenu
    journey/            StepHeader, StickyActionBar, MiniStepper
    illustrations/      Original SVG illustrations (no external assets)
  lib/
    db.ts               In-memory data store + application state machine
    tracker.ts           Derives the citizen-facing tracker stages
    journeySteps.ts      Derives the 5-step personalized journey timeline
    api-client.ts        Typed fetch wrapper used by all client pages
    session.ts           Anonymous session cookie (no login required)
    i18n/                English + Hindi dictionaries and the useI18n() hook
    state/                Accessibility preferences, read-aloud hook
    services/             The seven Mock*Service modules (see below)
  types/                 Shared domain types
  tests/                 Vitest unit + integration tests
```

## Database

Section 9 of the spec asks for a `users / applicant_profiles /
licence_journeys / documents / applications / payments / appointments / rtos
/ faq`-shaped schema. That schema is fully modeled in `src/types/index.ts`,
and it's currently backed by an **in-memory store** (`src/lib/db.ts`) rather
than Postgres or SQLite.

**Why:** this build environment has no network access to provision a
database server, and native SQLite bindings don't reliably survive
serverless cold starts on typical free-tier hosts. An in-memory store keeps
the demo honest (no silent data loss disguised as persistence) while
preserving the exact same schema and service boundaries a real database
would use.

**What this means in practice:** state resets when the server restarts, and
won't be shared across multiple server instances. For a hackathon demo
walkthrough in one sitting, this is invisible.

### Swapping in a real database

Every table is accessed only through `src/lib/db.ts` and the
`src/lib/services/*` modules — nothing else touches storage directly. To
move to Postgres or SQLite:

1. Replace the `Map`-based `DbShape` in `db.ts` with real queries (e.g. via
   `pg` or `better-sqlite3`).
2. Keep the exported function signatures (`getDb`, `documentChecklistFor`,
   `canTransition`) the same so the services and API routes don't change.
3. Add `DATABASE_URL` to `.env.example` and read it where you initialize the
   client.

## Mock services

`src/lib/services/` implements the seven services from spec section 10, each
with a clean interface so a future authorized integration could replace the
mock without touching the UI:

`MockEligibilityService` · `MockRTOService` · `MockDocumentService` ·
`MockApplicationService` · `MockPaymentService` · `MockAppointmentService` ·
`MockNotificationService`

`MockApplicationService` also owns the application state machine:

```
STARTED → PROFILE_COMPLETE → ELIGIBILITY_COMPLETE → DOCUMENTS_READY →
APPLICATION_DRAFT → APPLICATION_SUBMITTED → PAYMENT_COMPLETE →
APPOINTMENT_BOOKED → TEST_PENDING → TEST_COMPLETED → LICENCE_ISSUED
```

`canTransition()` only allows moving forward one step at a time (or
re-saving the current step), so e.g. booking an appointment before payment,
or paying before submission, is rejected server-side — not just hidden in
the UI. This is covered by `src/tests/journeyFlow.test.ts`.

## API layer

All routes live under `src/app/api/`, validate input with Zod, and scope
data to an anonymous, httpOnly session cookie (`src/lib/session.ts`) — no
login required:

`/api/rtos` `/api/eligibility` `/api/journey` `/api/documents`
`/api/applications` `/api/payments` `/api/appointments` `/api/tracker`
`/api/faq`

## The guided journey (Next Action Resolver)

The core differentiator: DriveSaathi doesn't just execute a checklist, it
always knows — from one single source of truth — where the citizen is,
what's blocking them, and what to do next.

**`src/lib/nextAction.ts`** is that source of truth. `resolveNextAction(application)`
takes the server's authoritative `Application` record and returns:

```ts
{ state, titleKey, messageKey, ctaKey, route, blocked, reasonKey? }
```

for every one of the 11 states in the state machine. It replaces three
things that used to be computed separately and could silently drift apart:
a routing-only mapping in `journeySteps.ts`, a messaging-only key lookup in
`tracker.ts`, and five independently hand-maintained "is this state too
early for this page" arrays scattered across
`documents`/`application`/`payment`/`appointment`/`confirmation`. Those five
guards are now one shared `isAtLeast(state, minimum)` check plus a single
threshold constant per page — a real state, not five copies of one.

`blocked` covers the one case in this state machine where reaching a state
doesn't guarantee the citizen can actually act on it: `APPLICATION_DRAFT` is
reached once documents are ready, but personal details and licence/RTO
selection are separate form fields the citizen may not have filled in yet.
Every other state's action is always available the moment it's reached —
deliberately not a general rules engine, just the one condition that's
real.

**`<NextActionCard>`** (`src/components/journey/NextActionCard.tsx`) is the
one reusable "here's what's next" component built on top of the resolver,
shown on the journey timeline, tracker, and confirmation screens — plain
styling on purpose (a border, a title, a message, one button), meant to
read as a trustworthy public-service prompt rather than a marketing card.

**Server stays authoritative.** Every page fetches `application` from the
API and calls `resolveNextAction`/`isAtLeast` on that server data — nothing
derives progress from client-only state. When the review step detects the
server doesn't actually have what the screen is showing (see "Recent
fixes" #7 below), the recovery action is "Sync application" — an in-place
re-fetch, not a full page reload — matching that same principle: the fix
for disagreement is always to re-ask the server, never to guess.

## Accessibility

Targets WCAG 2.1 AA: semantic HTML, visible focus rings, large touch
targets (44px minimum), a skip-to-content link, and a persistent
accessibility menu (top right) with:

- Text size (A− / A / A+)
- High contrast mode
- Reduced motion (also respects `prefers-reduced-motion` automatically)
- Read aloud (browser `speechSynthesis`, gracefully no-ops where unsupported)

All four preferences persist across visits via `localStorage`.

## Language

Full English + Hindi coverage (~200 keys) via `src/lib/i18n/`, including
navigation, every journey screen, errors, and FAQ content. Hindi renders
with a Devanagari-appropriate font stack (see "Known limitations" below for
why it isn't `next/font/google`'s Noto Sans Devanagari).

---

## Innovations beyond the base spec

Two features were added deliberately, past the literal checklist, to attack
the actual problem rather than just execute it:

**Icon-first / low-literacy mode** (`useAccessibility().simpleMode`) — a
persistent toggle, reachable both from the accessibility menu and a banner
right in the homepage hero, that swaps five key task screens (vehicle
picker, document checklist, journey timeline, eligibility result, tracker)
into large icon tiles with short labels and minimal prose. The spec's
persona explicitly includes "family members ... through the same inclusive
interface" with lower digital literacy than Aarav — text-size scaling alone
doesn't serve someone who struggles with reading at all; this does. See
`src/lib/documentIcons.ts` and `src/lib/journeyStepIcons.ts` for the icon
mappings, and any page with a `simpleMode` branch for the rendering.

**"Tell us in your own words" quick check** (`/journey/quick-check`,
offered as a secondary path alongside the step-by-step form from
`/journey/select-service`) — free text like *"I'm 17 and want a bike
licence in Bihar"* is parsed locally (`src/lib/quickParse.ts`, unit-tested
in `src/tests/quickParse.test.ts`) into vehicle/age/state, shown back to the
person as editable fields marked "detected" or "please choose" so they can
correct any misparse, then handed to the same onboarding flow everyone else
uses. **This is honestly labeled as simple pattern-matching, not a real AI
conversation** — the UI says so — because it only recognizes a handful of
English phrasings (vehicle keywords, a plausible age number, a known state
name) and would misfire on anything more open-ended, including Hindi free
text.

## Recent fixes

Several rounds of bugs reported from real browser testing (not just
API-level testing — see "Testing" above for why that distinction matters)
have been fixed:

1. **Licence/location step was a dead end.** The application form's step 2
   displayed `application.vehicleType`/`rtoId`, but nothing ever populated
   those fields — `saveLicence()` was reading them from the (empty)
   `Application` record instead of the onboarding profile, so it silently
   saved `undefined` back onto itself. The review page showed blanks, and
   submission failed a required-fields check with no way to fix it. Step 2
   is now a genuinely editable vehicle + state/district/RTO picker
   (`src/components/journey/LocationPicker.tsx`), pre-filled from
   `/api/journey`'s profile data and saved for real on continue.
2. **Re-entering onboarding after progressing further crashed with "Cannot
   move from APPLICATION_DRAFT to PROFILE_COMPLETE."** The application
   state machine's `transition()` only allows exactly-one-step-forward
   moves, but the onboarding screens call an unconditional "advance to
   PROFILE_COMPLETE / ELIGIBILITY_COMPLETE / etc." on every visit. Fixed
   with a new `ensureAtLeast()` — a no-op when already at or past the
   milestone, otherwise the normal strict transition — used by the generic
   `/api/applications` `advance` action. `transition()` itself stays strict
   and is still what guards submit/pay/book against real skips.
3. **Submitting a fully-filled-out review screen still failed with
   "Required fields are missing," even though every section visibly showed
   correct data.** Root cause: the whole data store lived only in memory
   (`globalThis`), so a dev-server restart silently wiped every in-progress
   application while the browser tab — never having been reloaded — kept
   showing its last-known (now stale) state. The giveaway is Next.js's own
   dev overlay badge reading "(stale)" after a restart. Fixed with
   best-effort file-based persistence (`src/lib/db.ts`'s `persistDb()` /
   `tryLoadPersisted()`): every mutation is mirrored to
   `.drivesaathi-data.json` in the project root, and `getDb()` reloads from
   it on first access in a new process. This is disabled during the test
   suite (`process.env.VITEST`) so tests stay isolated. Verified with an
   actual `kill -9` + fresh-process restart, not just a code read-through —
   the exact submit call that used to 400 now succeeds. The submit error
   path also got a defense-in-depth improvement: if the review screen shows
   complete data but the server still rejects it, that specific mismatch
   now surfaces a clear "your session didn't survive a restart, please
   reload" message with a one-click reload button, instead of the generic
   validation error.
4. **Enter key now advances the current step**, matching normal form
   behavior — added to the age input, the application form's single-line
   fields (name/DOB/mobile — not the multi-line address, where Enter still
   inserts a newline as expected), and the quick-check textarea (Enter
   submits, Shift+Enter for a newline, the common chat-input pattern). See
   `src/lib/keyboard.ts`.
5. **Mobile number now requires exactly 10 digits**, validated both
   client-side (immediate inline error) and server-side (a specific Zod
   `refine` in `/api/applications`, with the API route restructured to
   dispatch on `action` first so a validation failure returns its own clear
   message instead of falling through to a generic "Unrecognized request").
6. All of the above are covered by regression tests — including a
   component-level suite (`src/tests/applicationPage.test.tsx`) that
   renders the real page with React Testing Library rather than only
   hitting the API layer, which is what let the licence-step bug ship
   undetected in the first place. Fixing that test suite itself surfaced
   one more gap worth naming: Testing Library's automatic cleanup between
   tests never engaged (this project doesn't run Vitest with `globals:
   true`), so a second test in the same file was silently rendering on top
   of the first's leftover DOM. `src/tests/setup.ts` now calls `cleanup()`
   in an explicit `afterEach`.
7. **The review screen could display data the server no longer had.** Fix
   #3 above stopped the *submit* failure, but didn't address why it only
   ever surfaced at that one step: every earlier step (personal details,
   licence, documents) just saves whatever's currently on screen — those
   requests succeed regardless of what the server's overall record looks
   like. `submit()` was the only point that ever checked all three pieces
   together, so it was the only place a mismatch between "what the browser
   last rendered" and "what the server actually has" could surface — and by
   then it looked like a failure with no clear cause. The review step
   (step 4) now re-fetches the live application, documents, and RTO from
   the server the moment it's entered, rather than trusting state
   accumulated across the wizard. A real gap now shows up immediately as a
   visible warning with a disabled submit button and a reload prompt,
   instead of only failing after the citizen clicks submit. Covered by a
   test that simulates exactly this: walk through steps 1–3 normally, then
   have the mock server "forget" the application's data (standing in for a
   restart) before entering review — the warning and disabled button appear
   right away.
8. **Saving the licence step could silently erase personal details on the
   server** — a second, independent cause of the same "Required fields are
   missing" symptom as #3 and #7, found and fixed separately from this
   session's own testing. Each wizard step's `saveDraft` call sends only the
   fields it owns (e.g. step 2 sends `{vehicleType, rtoId}`, no
   `personalDetails` key at all), but the API route was constructing the
   object passed to the service with all three keys always present —
   `personalDetails: draft.data.personalDetails` evaluates to `undefined`
   when that key was absent from the request, but the key `personalDetails`
   itself still exists on the resulting object literal. `saveDraft()` then
   applied updates with `Object.assign(app, fields)`, which — critically —
   overwrites a target property whenever the *key* is present on the
   source, regardless of whether its *value* is `undefined`. So saving the
   licence step after the personal-details step silently wiped
   `personalDetails` back to `undefined` on the server, even though the
   browser kept showing what the citizen had typed. This is a distinct bug
   from #7: #7 made a mismatch *visible* once it happened; this is one
   concrete way a mismatch could happen in a single unbroken session, with
   no restart or stale tab involved. Fixed by having the route omit keys
   for fields that weren't in the request, and having `saveDraft()` apply
   each field independently (merging `personalDetails` rather than
   replacing it) instead of one blanket `Object.assign`. Covered by a
   regression test that saves personal details, then saves licence/RTO
   alone, and asserts personal details survived.
9. **Guided-journey consolidation.** Introduced the Next Action Resolver
   (see "The guided journey" above) and used it to replace the five
   duplicated page guards and three separate "what's next" computations
   described there. Also renamed the review step's recovery action from a
   full "Reload page" to "Sync application" — same underlying re-fetch, but
   in place rather than a full browser reload, with its own "Syncing your
   application…" loading state. Covered by a new `nextAction.test.ts`
   (every state's action is distinct, the blocked case, and that
   `isAtLeast` agrees with all five former guard thresholds across every
   state).

## Setup

```bash
npm install
npm run dev
```

Open http://localhost:3000. No environment variables or database setup are
required — see `.env.example`.

## Testing

```bash
npm run build   # production build + type check
npm run lint    # ESLint
npm test        # Vitest — unit + integration tests
```

46 tests currently cover: the eligibility engine's age/vehicle/location
rules, the application state machine's forward-only transition guard
(including the idempotent re-entry case), the Next Action Resolver
(every state's title/message/CTA/route, the one blocked case, and that
`isAtLeast` agrees with every former guard threshold), the document
checklist's required-vs-optional logic, the quick-check text parser's
vehicle/age/state extraction (including its honest failure modes —
out-of-range numbers, ambiguous phrasing), draft saves correctly merging
rather than clobbering data across separate wizard steps, a
component-level suite that renders the real application page and catches
client-side wiring bugs API-only tests miss, and an end-to-end
integration flow (create → submit → pay → book, including the three
"should fail" cases: booking before payment, double-booking the same
application, and two applications racing for the same slot).

**Not yet implemented:** Playwright E2E tests and an automated axe
accessibility audit (spec section 42). Manual verification instead:
`npm run build` type-checks and compiles all routes cleanly, `npm run lint`
is clean, and every page was smoke-tested via the running server (200
status, no client-crash markers) plus a full manual walkthrough of the
citizen journey via the API layer.

## Demo flow

1. `npm run dev`, open the homepage.
2. **Start my licence journey** → first-time licence (only implemented
   option) → pick a vehicle → search/select a state, district, and RTO →
   enter an age.
3. See the eligibility result, then the personalized 5-step journey.
4. Mark the four required documents ready.
5. Fill in personal details (synthetic data only) → confirm licence/location
   → review → **Submit demo application**.
6. Pay the synthetic ₹350 fee (clearly labeled as simulated).
7. Book one of the synthetic appointment slots.
8. See the confirmation screen (application ID + transaction ID +
   appointment), then open the tracker.
9. On the tracker, use the "Simulate" button to preview test-pending →
   test-completed → licence-issued, since a real test can't happen in a
   demo.

## Known limitations

- **Persistence:** best-effort file-based (`.drivesaathi-data.json`), not
  Postgres/SQLite — see "Database" and "Recent fixes" above. It survives
  local dev-server restarts but is not multi-instance-safe and won't
  persist on read-only-filesystem serverless hosts (the write silently
  no-ops there, same as before this existed).
- **Fonts:** the spec asks for Inter / Noto Sans / Noto Sans Devanagari via
  Google Fonts. This build environment couldn't reach
  `fonts.googleapis.com`, so `src/app/globals.css` uses a system-font stack
  chosen to closely match Inter's metrics and to give native Devanagari
  rendering on most devices. To restore the exact spec'd fonts on a host
  with open network access, reintroduce `next/font/google` in
  `src/app/layout.tsx` — see the comment left in `globals.css`.
- **Deployment:** this repo is deploy-ready (`npm run build && npm start`,
  or push to Vercel/Netlify) but hasn't been deployed to a public URL from
  this environment.
- **Renewal / Replacement:** intentionally shown as "Coming soon" only, per
  spec scope.
- **Test outcomes:** the driving test itself is simulated via an explicit
  "Simulate" control on the tracker (not modeled as a real pass/fail
  branch) — spec section 42 notes a failed-test outcome isn't simulated
  yet; this build doesn't add one either.
