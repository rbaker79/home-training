# Home Training

Builds a 4-week at-home exercise program from a profile (age, weight, goals, equipment, schedule) and tracks your workouts. Supports multiple profiles, each with its own goals, program and history.

**Live site:** https://rbaker79.github.io/home-training/ (once GitHub Pages is switched on for this repository)

## Install on iPhone

1. Open the live site in Safari.
2. Tap **Share**, then **Add to Home Screen** (leave *Open as Web App* on), then **Add**.
3. Open **Training** from the Home Screen. It runs full screen with its own icon.

After the first open it works with no signal: workouts are saved on the phone and sent to your account when you are back online. Sign-in itself needs a connection. Updates pushed to GitHub appear the next time the app is opened online.

## Apple Health

Web apps can't use Apple Health directly, so the app goes through Apple's Shortcuts app. Each person sets up two shortcuts once on their iPhone; step-by-step instructions are in the app under **Profiles → Apple Health**, where the Health buttons are also switched on.

- **Training to Health** - after *Save workout*, tap *Save to Apple Health*. The workout (start time, minutes, estimated calories) is logged in Health and counts toward Activity rings.
- **Training Weight** - on the Progress tab, *Get my latest weight from Apple Health* runs the shortcut, which copies your latest weight; come back and tap *Paste weight from Health*.

Calories are an estimate (about 3.5 METs for lifting and 5 for cardio, from your body weight). Saving to Health is a tap each time; a web app can't do it in the background.

## Run it

- **Simplest:** double-click `index.html`.
- **Or:** `npm start` and open http://localhost:5173 (lets you open it from a phone on the same Wi-Fi using your computer's IP address).

No install step and no dependencies. Until cloud saving is set up (below), data is saved in your browser only (localStorage). Use **Profiles → Export data** for backups; note that `index.html` opened directly, `localhost:5173` and the live site each keep separate browser data.

## Cloud setup (accounts + saving to the cloud)

The app can use a free [Supabase](https://supabase.com) project so each person signs in with their own email and password and sees only their own data, on any device. Menu names in the Supabase dashboard change from time to time; look for the nearest match.

1. **Create a project** at supabase.com (New project). Pick any name and a database password you keep somewhere safe.
2. **Create the table:** open *SQL Editor*, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and run it. This creates one table and the rules that keep each account's data private.
3. **Copy two values** from *Project Settings → API Keys* (and *Data API* for the URL): the **Project URL** and the **Publishable key** (older projects call it the `anon` key). Never use a secret / `service_role` key here.
4. **Paste them into [`js/config.js`](js/config.js)** as `supabaseUrl` and `supabaseKey`, then commit and push. Both values are meant to be public.
5. **Tell Supabase where the site lives:** *Authentication → URL Configuration → Site URL* = `https://rbaker79.github.io/home-training/`. Confirmation and password-reset emails link back there.
6. **Optional:** *Authentication → Sign In / Providers → Email* → turn off *Confirm email* if you do not want new accounts to wait for a confirmation email (the built-in email service only sends a few messages per hour).

After that the site opens on a sign-in screen. Each person chooses *Create an account*. Data already saved in a browser can be copied into an account the first time that person signs in there.

How saving works: every change is stored on the device immediately and sent to the account about a second later. Opening the app on another device loads the newest copy. If the same account is edited on two devices at once, the most recent save wins. Free Supabase projects pause after about a week with no activity; restore it from the Supabase dashboard if that happens.

## How to use

1. **Profiles** - add a profile for each person: age, height, weight, experience, main goal, other goals, days/week, session length, equipment, and any joints to go easy on. *I train at Planet Fitness* ticks the equipment most Planet Fitness clubs have; untick anything your club lacks.
2. **Today** - shows only the next session, so you can focus on one day. *Start workout* opens it. When a week is done, a short check-in (*Too easy / About right / Too hard*, plus an optional note) builds the next week.
3. **In a workout** - each set is pre-filled with a suggested weight and reps. Use − / + (or type) to change them to what you actually did, then tick the set. You can add or remove sets. Both the suggestion and what you did are saved. Ticking a set starts a **rest timer** (the exercise's rest time; −15 / +15 / pause / skip; beeps for the last 3 seconds). Warm-up and cool-down have **Guide me**, which times each item in turn and ticks it off, and a ▶ timer on each timed item. Both can be switched off at the top of the workout. Timers keep correct time if the phone locks, and keep the screen on while running where the phone allows. **Swap** on any lift replaces it for today (or the rest of the block): same-muscle alternatives, anything that uses a piece of equipment you pick, or an exercise you type in. Cardio shows the planned minutes: adjust to what you actually did (more or less) and tick it; cardio can also be swapped to another machine or something you name.
4. **Want to do more?** - at the bottom of a workout, ask for an extra strength, core, cardio or stretch item, or record anything else you did. Outside a workout, *Did something else?* on the Today tab logs walks, rides, classes and so on.
5. **Week** - the whole week at a glance with days collapsed; open a day to see details, *Swap* an exercise, or start a different session. *Build a different variation* gives a fresh mix.
6. **Progress** - weekly consistency, active minutes, suggested-vs-done for every past workout, body-weight trend, last/best load per lift, and history.
7. **Tap any exercise name** for a description: what it works, numbered steps, the main mistake to avoid, a *Step-by-step* walkthrough (one step per screen) and *Find a video*. You can save your own preferred video link per exercise.
8. **Updates from your log** (top of the Week tab) - after each logged workout the app tells you what to do next time for each lift, and *Build next block from my history* creates the next 4 weeks from what you actually did.

## How programs are built

| Input | Effect |
| --- | --- |
| Main goal + other goals | Splits each session's time between strength, cardio and mobility (main goal weighted 2x the others). Fat loss counts half toward strength, half toward cardio. |
| Main goal | Sets/reps/rest: strength 3-4 x 6-12, fat loss 3 x 10-15 with short rests and paired exercises, general health/cardio 2-3 x 10-12. |
| Height + weight | BMI 30+: low-impact cardio only (bike / elliptical first, treadmill as walking). BMI 35+: also no advanced exercises and gentler intervals. Under 18.5: less cardio, more strength. BMI is a rough guide and is only used for these adjustments. |
| Age | 50+: longer warm-up, low-impact cardio only. 60+: higher reps, longer rests, balance drill in warm-up. 65+: no advanced exercises. Heart-rate zones from 208 - 0.7 x age. |
| Experience | Limits exercise difficulty; beginners stop further from failure. |
| Equipment | Home kit and gym machines (Planet Fitness list included). Only exercises you can do are chosen; compound moves are preferred over single-joint machines; weighted versions preferred. A cardio machine is used for steady and interval work, otherwise a bodyweight circuit. |
| Limitations | Exercises that commonly aggravate that area are excluded. |
| Days per week | 2-3 days: full-body sessions A/B/C. 4+ days: adds cardio-and-mobility-focused days. |

Each block: week 1 learn, week 2 add reps, week 3 extra set on main lifts, week 4 deload. **Only the current week is planned.** The next week is built when this one is done, from the logged weights and reps, cardio minutes, swaps and the check-in answer; the Week tab has *Plan week N now instead* if you want it earlier.

## How updates are generated

Everything is per profile, from that profile's own log.

| What the log shows | Update |
| --- | --- |
| Every set reached the top of the rep range, with a load | **Move up** about 5% (minimum 2.5 lb / 1 kg) |
| Every set reached the top, no load (bodyweight or band) | **Progress** to a harder version of the same movement |
| A set fell below the bottom of the range | **Back off** about 10% |
| In between | **Hold** the load and add a rep per set |
| Went heavier than suggested and still hit every rep | **Move up** about 10% instead of 5% |
| Chose lighter than suggested | **Hold** at the load you chose until every set reaches the top |
| Extra strength work added in 2 of the last 3 sessions | Next block has one more set per lift |
| Cardio done 10%+ over plan in each of the last 2-3 logged sessions | Next block gives cardio a bigger share of each session |
| Cardio 15%+ short in 2 of the last 3 | Next block trims cardio (unticked cardio is ignored) |
| An exercise swapped out and kept, or swapped out twice | Left out of the next block; the replacement is preferred |
| Assisted pull-up machine, all reps done | Less assistance next time |
| Exercise skipped the last two times | **Swap** it out |
| Last 3 sessions rated 9-10 effort / 4 or less | Next block has one fewer / one more set per lift |
| Under 60% of planned sessions after 2+ weeks | Suggests fewer days or shorter sessions |
| Fat-loss goal and body weight flat for 2+ weeks, or dropping over ~1% a week | A note on walking / eating enough |

*Build next block from my history* keeps the lifts you are progressing on, starts them at the suggested loads, brings in the harder versions, and leaves out what was skipped. The program page lists what changed.

This is general fitness guidance, not medical advice. Check with a doctor before starting if you have a health condition.

## Develop

```
npm test        # generator rules + UI smoke test (Node 18+)
```

See `CLAUDE.md` for the code map and ideas for next features.
