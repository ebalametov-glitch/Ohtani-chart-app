# Ohtani chart app

## Status

Steps 1 to 3 of 5 are built: schedule, goals, grid and actions; check-ins, sleep, reviews and sync; progress reports with monthly export (print to PDF, or CSV for Excel). Step 4 (reminders) is built; options are on the Settings tab. The app is hosted on Cloudflare Pages (build output directory `app`, API in `functions/`); the D1 binding `DB` and the sign-in settings are made in the Cloudflare dashboard.

- Run: open `app/index.html` in a browser. No install or build is needed.
- Test: `npm test`
- Never commit real goals, schedules, backups or keys. `.gitignore` blocks the usual file names; check each commit as well.

# Specification

2026-12-01

## Purpose and platform

A personal goal-tracking app based on the Ohtani chart, for one user, on PC and iPhone. The specification was approved on 2026-12-01.

- One web app, added to the iPhone home screen and used in the PC browser.
- Cloudflare hosts the app, stores the data in D1, syncs devices and sends notifications. Cloudflare Access handles sign-in.
- No AI API key. Claude connects to the data through the Cloudflare connector.
- Reminders and app text are in English.
- A separate D1 database is used only for this app. The connector can have broad access to the Cloudflare account.

## Goals, grid, actions and schedule

**Goals and grid**

- 2–3 goals, each with its own selectable grid: 1 goal, 8 areas, up to 8 actions per area. Empty cells are allowed.
- Areas and actions are shared between goals. A shared action is ticked once, counts for every linked goal and is marked as linked.
- On a phone, one 3×3 block is shown at a time.

**Actions**

- Results are yes, no or partial. Partial records a number against a target, such as 5 of 8 glasses.
- Each action has its own success target, such as 80%. Weekly actions are judged by week.
- A warning appears when one day holds too many actions (suggested limit: 10).

**Weekly schedule**

- A 30-minute grid like the attached timetable, mostly the same every week, with one-off changes for particular dates.
- Any schedule item, such as gym, can also be marked as an action. It is entered once, linked to its goals and areas, and tracked from its scheduled slots.
- Fixed items (work, gym) cannot overlap. Flexible items are offered free slots. Background items (water) can overlap anything.
- Travel and rest are blocks too. A clash shows red with the nearest free slot.
- Free time is calculated per day and week.

## Check-ins, reviews, sleep and reminders

**Daily review (about 2 minutes)**

1. Opens 90 minutes before planned bedtime, or at the nearest free slot.
2. If not done, one reminder follows 45 minutes later.
3. Closes at planned bedtime. Unticked actions become missed; mood and notes stay blank.
4. Actions scheduled after the review can still be ticked until bedtime.

Inputs: open actions, mood and energy (1–5), why missed, what went well, how you feel and one improvement. Tap choices plus optional text or dictation. Miss reasons include time, forgot, health and blocked.

**Corrections:** allowed for 24 hours after closing, with a required reason, and marked in the history. After that the day is locked.

**Pause:** illness or travel days do not count as missed.

**Weekly review:** required inputs are biggest win, main obstacle, next week's focus and overall rating. It gets one reminder, then closes.

**Sleep**

- Planned times come from the schedule. Actual times are recorded with Going to bed and I'm awake, and can be corrected under the rule above.
- Reports show hours slept, bedtime delay and consistency.

**Reminders**

- Sent to the iPhone (iOS 16.4 or later) by Cloudflare. The app must be added to the Home Screen.
- Reminders go to the iPhone only. iPhone does not allow buttons on web notifications, so tapping one opens the app.
- A reminder before an activity has nothing to record. When the activity ends, a second one asks about it, and tapping it offers Done, Partial, No, Snooze and Skip.
- The app works out the next 7 days of reminders and updates them after each sync, so open it at least once a week.
- Scheduled activities remind only when tracked as an action; background items remind at their exact time; a number action about water is spread through the day. Skip closes the reminder and records nothing.
- Defaults (minutes before and daily number adjustable in the app): 30 minutes before scheduled actions such as gym; water spread across waking hours and shifted if you drink late; reviews when they open, plus one follow-up 45 minutes later.
- Nothing during sleep hours; at most 8 a day, reviews first.
- The Worker (`workers.dev`) runs the timer, because Pages cannot run on a schedule. The notification signing keys are created on first use and stored only in the D1 database.

## Reports and AI

**Progress report:** each goal has its own report, with a section per area and a row per action.

- Daily squares or circles run from the start date to today plus 7 days.
- States: done, partial, missed, not scheduled, upcoming (faded).
- Scores cover the last 30 days; squares show everything since the start. Monthly reports score that month.
- Upcoming days are highlighted where an action is below target, showing what is needed to recover.

**Also included**

- The 9×9 grid coloured by progress.
- The 5 actions furthest below target.
- A Pareto chart of miss reasons.
- Monthly export to PDF or Excel.

**AI through Claude scheduled tasks**

- Daily: reads your entries overnight and leaves a short note and any suggestions.
- Weekly: after your weekly inputs, adds a short summary of progress and daily notes.
- Patterns, such as sleep against gym attendance, appear only once there is enough data.
- Reminder changes are suggestions only: Accept, Edit or Reject.

Scheduled tasks need a paid Claude plan and use its usage limits.

## Build order

1. Schedule, goals, grid and actions.
2. Check-ins, sleep, daily and weekly reviews, sync.
3. Progress reports.
4. Reminders.
5. Claude daily and weekly analysis.

Later option: an iPhone Shortcut that sends Health sleep data automatically.

**Confirmed rules**

- The weekly review opens on Sunday, 90 minutes before bedtime. Its reminder and closing time work the same way as the daily one.
- If the weekly review is missed, the weekly report still shows the figures, marked "Review missed".
- The 24-hour correction window also applies to the weekly review.
- Sign-in replaces the separate PIN discussed earlier.
