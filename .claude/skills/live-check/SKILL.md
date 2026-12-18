---
name: live-check
description: Checks a change or reproduces a bug in the real running Minimap dev app with `npm run live` (own profile, CDP): screenshots, clicks, container widths, a filmed state transition and console marks. Use when a UI change, layout in narrow panes, a flicker or a state transition needs to be seen in the real app, when a bug does not show in unit tests, or before moving a UI ticket to review ("in der App prüfen", "live prüfen", "nachstellen").
---

# Live check in the real app

Read `docs/howto/live-pruefung.md` first. It holds the commands and the rules.

1. **Start.** Run `npm run live -- start --folder=<folder>`. Pick a folder whose sessions the check may touch. Prefer a sample folder. Never pick the folder of sessions that are running right now: a pane attaches its terminal to a background session, and two processes would then write into one session. Card previews attach too: after each `click` the tool prints the sessions it is attached to (`npm run live -- sessions` any time). If one shows up, type nothing into it and prefer a folder without running sessions. The own profile lets the user's Minimap stay open. Don't start it while an E2E run is going.
2. **Look before you change anything.** Take a `shot` and use `eval` to list buttons or texts. Then reach the state with `click`. For layout, open an ended session: its reading view attaches nothing.
3. **Reproduce.**
   - For layout: `width <container> <px…>`.
   - For a transition: add temporary `console.log('[MARK]', …)` lines where the state changes, then `film <selector>` and `logs --since=<n> --grep=MARK`. Read the contact sheet and the log together: they show what was mounted, in what order, and what the user saw.
4. **Diagnose from what you saw, not from a guess.** Then fix it, add a unit, component or E2E test for the cause, and check again live.
5. **Clean up.** Run `git restore` on the files with marks and `npm run live -- stop`. If the check resumed or started a background session, stop it with `claude stop <id>` only if the user agrees, never by killing its process (the daemon restarts it); otherwise tell the user it is still running.

Report what the live check showed: which widths or frames, and what was and wasn't checked.
