# Home Training - notes for Claude Code

Zero-dependency web app: plain HTML/CSS/JS, no build step, no framework. Keep it that way unless asked.

## Hosting
Served by GitHub Pages from the `main` branch root of `rbaker79/home-training`. Pushing to `main` updates the live site. Never commit a Supabase secret or `service_role` key; only the publishable key belongs in `js/config.js`.

## Commands
- `npm test` - runs `node --test` (generator rules + fake-DOM UI smoke test). Run after any change.
- `npm start` - static server on http://localhost:5173. `index.html` also works opened directly.

## Code map
- `js/exercises.js` - exercise library + EQUIPMENT / LIMITATIONS / GOALS lists. One `e(...)` line per exercise.
- `js/howto.js` - how-to content per exercise id (`muscles`, `steps`, `watch`). A test fails if an exercise has no entry.
- `js/generator.js` - pure logic (no DOM). `analyze(profile, program, logs, {bodyweight})` reviews a profile's logs and returns per-exercise suggestions, notes and `keep/avoid/prefer/targets`; pass it as `generateProgram(profile, {seed, review})` to build the next block from history. Programs are built **one week at a time**: `generateProgram(profile, {seed, review, weeks})` builds week 1 only by default (`weekly: true`, `blockWeeks: 4`); `generateNextWeek(profile, program, logs, {feeling, note, bodyweight})` builds the next week from logs, kept swaps and the weekly check-in (`easy/right/hard` -> sets ±1). Never rebuild a week that has a logged session or a workout in progress. `generateProgram(profile, {seed})` returns `{ weeks: [{ days: [{ blocks: [{ type, items }] }] }], guidance }`.
- `js/timer.js` - `createTimer({now, onSegmentEnd, onSegmentStart, onDone, onChange})`: segment countdown kept as an end timestamp (survives lock/reload via `serialize()/restore()`), and `doseSegments()` turning "45 sec / side" etc. into steps. Used for rest (auto on set tick), guided warm-up/cool-down and single-item timers. Saved per profile in localStorage `homeTraining.timer.<profileId>`, not synced.
- `js/health.js` - Apple Health via the Shortcuts app (HealthKit isn't available to web apps): `HEALTH.saveWorkoutUrl(log, profile)` builds `shortcuts://run-shortcut?name=Training%20to%20Health&input=text&text=<JSON {name, minutes, start, end, calories, distance}>`; `HEALTH.weightUrl()` runs "Training Weight", which copies the latest weight; `HEALTH.parseWeight(text, units)` reads it back after a Paste tap. The shortcut names are part of the user's setup - don't rename them. Setup steps are shown in `healthCard()` in app.js.
- `js/config.js` - Supabase URL + publishable key. Empty = device-only mode with no sign-in.
- `js/cloud.js` - `createCloud({url, key, fetch, storage})`: Supabase auth (email/password) and one-row-per-account storage over plain fetch, no library.
- `supabase/schema.sql` - the `app_state` table, row level security and grants. Run once in the Supabase SQL editor.
- `js/storage.js` - localStorage load/save. Key `homeTraining.v1` when signed out, `homeTraining.v1.u.<accountId>` when signed in. `store.save()` stamps `updatedAt` and calls `store.onSave`, which app.js uses to push to the cloud (debounced). Newest `updatedAt` wins between device and cloud.
- `js/app.js` - all UI (tabs: Today = next session or the workout in progress, Week = `viewProgram`, Progress, Profiles): render functions return HTML strings; clicks go through `data-action` handlers in `actions`.
- `css/styles.css` - styles, light/dark via CSS variables.
- `manifest.webmanifest`, `icons/` (drawn from `icons/icon.svg`), `sw.js` - Home Screen app + offline. `sw.js` is network-first for this site's files (3 s fallback to cache) and never touches Supabase requests. **Any new file the app loads must be added to `SHELL` in `sw.js`** (`tests/offline.test.js` fails otherwise); bump `VERSION` when removing or renaming files.
- `tests/` - `offline.test.js` (service worker, manifest, icons), `cloud.test.js` + `fake-supabase.js` (accounts and sync against an in-memory stand-in), `generator.test.js` (program rules, progress review, how-to coverage), `ui-smoke.test.js`.

## Data notes
- `normalizePrograms()` in app.js is a one-time update for programs from before weekly planning: keeps weeks with logs or a workout in progress, drops untouched future weeks.
- `state.prefs`: `{ autoRest, sound }` (missing = on), `health` (missing = off).
- Drafts carry `startedAt`; logs carry `finishedAt` (real workout length for Health) and `healthSentAt` once sent. Body weight entries from Health have `source: 'health'`.
- `HT.CONFIG.now` and `HT.CONFIG.openUrl` are test hooks (fake clock, capture opened links); leave them unset in `js/config.js`.
- Profile: `heightCm` (optional) + `weight`/`units` give `bodyStats()` -> BMI, used in `lowImpactOnly`, `effectiveLevel`, cardio share and guidance.
- Equipment entries have `group` (free / cardio / machine) and `pf` (typical Planet Fitness). Exercises may have `iso` (picked after compound moves) and `assist` (weight helps; progress = less weight).
- Workout cardio blocks carry `log: { sugMin, min, done }` (planned vs. done minutes); extra cardio is its own block with `extra: true`. `analyze()` returns `cardioAdj`/`cardio` from these.
- Swapped items carry `swappedFrom`, `swappedFromName`, `swapKeep`. User-named exercises have ids `named-<slug>` (`namedItem()`), no how-to entry.
- A logged set is `{ sugWeight, sugReps, weight, reps, done }`: what the app suggested and what the person did. `analyze()` compares them.
- `state.drafts[profileId]` is the workout in progress (one per profile). Items added through "Want to do more?" carry `extra: true`; free-text ones also `custom: true`.
- Logs with `kind: 'activity'` are other activity (name + minutes, no blocks); they count toward active minutes, not planned sessions.
- `suggestFor(item, record)` pre-fills a workout; `extraItem(profile, kind, {exclude, patterns})` picks extra work.

## Conventions
- Scripts are classic (not ES modules) so `file://` works. Files use a small UMD wrapper: browser attaches to `window.HT`, Node uses `module.exports`.
- Escape all user text with `h()` before putting it in HTML.
- No `alert`/`confirm`; destructive buttons use a tap-again confirm (`ui.confirm`).
- If the saved state shape changes, bump the storage key or add a migration in `storage.js`.
- Exercise safety rules live in `available()` in generator.js (equipment, level, limitations, impact). New rules need a test.

## Ideas for next steps
- Illustrations or curated demo videos per exercise (today: text steps + YouTube search link + user-saved link in `state.videos`)
- Auto-suggest next load from the last logged session
- Per-day scheduling (assign days to weekdays) and reminders
