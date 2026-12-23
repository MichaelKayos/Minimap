---
name: ready-for-orchestrator
description: Ends a grilling or clickdummy session by checking every ticket of the area for unattended work and handing the ready ones to the Autopilot (Auslöserspalte). Use when a grilling or ui-clickdummy session ends, or when asked to hand tickets to the orchestrator or Autopilot ("übergeben", "für den Autopilot vorbereiten").
---

# Hand an area's tickets to the Autopilot

The Autopilot picks tickets without a click and gives each to an **orchestrator** session that builds it alone in a worktree (see **Autopilot**, **Orchestrator**, **Auslöserspalte** in `GLOSSARY.md`). Nobody answers its questions while it runs, so every ticket it takes must be **AFK-ready**: decided, self-contained, checkable. This skill closes the design session and makes the area's tickets AFK-ready, or says plainly which ones are not.

## 1. Read

Read `CLAUDE.md`, `docs/agents/issue-tracker.md`, `docs/agents/triage-labels.md`, `GLOSSARY.md`, the area's `spec.md` (or `specs/<topic>.md`), every ticket under `.scratch/<area>/issues/`, and `.minimap/workflow.json` (which column `ready-for-agent` maps to, `sessionTarget`).

Done when: you have the list of the area's open tickets with type, status, `stage` and `**Blocked by:**`.

## 2. Record the session

Every decision the user took in this session (grilling answers, clickdummy rounds) stands in the spec as a numbered decision and in the criteria of each ticket it touches. An accepted clickdummy ticket is `resolved`, its prototype README is current. Questions still open: ask them now as one grilling round (numbered, recommended answer each) and record the answers.

Done when: nothing the user decided lives only in this conversation, and no open question is left in the spec or under any ticket's `## Comments`.

## 3. Check each ticket

Apply every rule to every open ticket of the area:

- **Type** is `task` or `bug`; the Autopilot takes only these. Other types (`prototype`, research) go to a person.
- **What to build** and a `Plan:` line that names the decisions it relies on.
- **Criteria** each checkable by an agent from code, tests or commands, and buildable on the code that will exist once its blockers are done. A criterion only a person can judge (look and feel, a real device, an account) moves to a manual check under `## Comments` or makes the ticket `ready-for-human`.
- **Blocked by** complete, including tickets of other areas (`<area>/NN`). The Autopilot takes the smallest number first among unblocked tickets, so numbers follow the build order.
- **Size**: one session can finish it with a green check. Split a ticket that cannot.
- **No open question** in the ticket or in the parts of the spec it names.

Fix what you can without a new decision (wording, a missing blocker, a criterion phrased as a check). A gap that needs a decision goes into the grilling round of step 2.

Done when: every open ticket has a verdict, **Autopilot**, **Person** or **Needs work**, with the reason in one line.

## 4. Hand over

Show the verdicts as one table (ticket, type, blockers, verdict, reason) and ask the user with `AskUserQuestion` which tickets go to the Autopilot; recommend all with the verdict **Autopilot**. Then:

- Handed over: `**Status:** ready-for-agent` and no `stage`, so the card stands in the column `ready-for-agent` maps to (the Auslöserspalte, "Ready" by default). Add under `## Comments`: date and "Übergabe an den Autopilot".
- **Person**: `**Status:** ready-for-human`, reason under `## Comments`.
- **Needs work**: `**Status:** needs-info`, the missing piece under `## Comments`.

Done when: every open ticket's status says its verdict, and the user has confirmed the list.

## 5. Land it where the Autopilot reads

The Autopilot reads the tickets of the folder open in Minimap, so they count only once they are on the branch checked out there. Commit (`<area>: Übergabe an den Autopilot`). If this session worked on another branch or worktree, ask the user whether to merge it into that branch; merge or push only on their answer.

If the tickets belong to a pull request (the branch they landed on is its head branch, or the area's spec or tickets name it), move it to `refinement` with `stage-pr`, and label it `autopilot` once at least one ticket was handed over:

```bash
gh pr list --head <branch> --json number,url   # or the PR the spec names
gh label create autopilot --description "Tickets dieses PRs liegen beim Autopilot" --color 006B75 2>/dev/null
gh pr edit <pr> --add-label autopilot
```

If its record exists (`.minimap/pull-requests/`), refresh it with `pr-record.mjs --sync` (see `sync-prs`). No related PR: offer `start-pr "<title>" refinement` on the branch the tickets landed on; without one, say so in the report.

Done when: the commit exists, the user knows on which branch the tickets wait, and a related PR is in `stage:refinement` and carries `autopilot`.

## 6. Report

Name the PR you labelled `autopilot` (or that there is none), the order the Autopilot will take the handed-over tickets (unblocked first, then smallest number), which tickets wait on blockers and which, what stays with a person, and whether the Autopilot is switched on (button "Autopilot" in "Alle Sessions").
