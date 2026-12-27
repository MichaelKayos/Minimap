---
name: "Ticket umsetzen mit /implement-ticket"
description: "Autopilot: Ticket im eigenen Worktree mit /implement-ticket umsetzen, Teile parallel, Prüfungen, Review und Politur am Ende, ohne Rückfragen, danach in Verify."
entries:
  - auto-ticket
default:
  - auto-ticket
---

/implement-ticket {{file}}

You are working without me: the Autopilot started you in this ticket's worktree, which Minimap already created. These answers apply instead of questions:

- First push this ticket branch to the remote of the main folder to claim the ticket.
- Step 2: run `npm install`; this fresh worktree has no node_modules. You are already in the ticket's worktree: do not create another worktree for the ticket and do not switch branches. The base is the current HEAD, the result stays on this branch, no merge.
- Steps 5 to 6a as written: parts in parallel with only the fast checks, then the expensive runs, review, improve and polish at the end.
- Size the team and the heavy runs to the resource budget in CLAUDE.md, measured before each heavy step and counting other Autopilot sessions; when it is short, run fewer writers and wait for running checks to finish.
- Ask only on real ambiguity; with a window the session then waits for me. Without a window write a new line starting with `**Frage:**` under `## Comments` in the ticket, commit and push, open or update the draft PR with the question and end the run.
- Step 7: hand over as described there: tick the met criteria, set stage: verify, add the command results under "Comments", commit. Push your changes and open or update a draft PR targeting the branch checked out in the main folder. Do not merge.
- If `npm run check` is red at the end, do not set stage: verify: leave the ticket in its column and write under "Comments" a line starting with `**Check rot:**` (exactly these words), followed by the output.
