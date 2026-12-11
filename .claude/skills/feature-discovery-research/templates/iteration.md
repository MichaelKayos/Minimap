---
id: ITER-01
type: iteration
title: "Iteration ITER-01: <item title>"
status: in-progress
mode: standard
started: 2026-01-31
completed: none
item_ref: <tracker key or repo-relative path of the item file, as the adapter reads it>
repository_commit: unknown
current_step: 2
agents_planned:
  - problem
  - solutions
  - product-fit
  - feasibility
  - ux
  - risk
  - review
agents_completed: []
agents_failed: []
agents_unavailable: []
gates_passed: []
gates_failed: []
gates_waived: []
execution: parallel
run_id: <unique ID of this run, e.g. 2026-01-31T09:00Z-a1b2>
heartbeat: <ISO date-time with zone of the last manifest update, e.g. 2026-01-31T09:00:00Z>
attended: true
previous_iteration: none
config_file: <path of the configuration file, or unknown>
tags: []
---

# Iteration ITER-01: <item title>

<!-- The manifest of one run; file iterations/ITER-NN/ITER-NN.md. Update the frontmatter and the step log after every SOP step (references/research-sop.md), refreshing heartbeat; before each write, check that run_id is still this run's (run lock and takeover: references/research-sop.md step 2). current_step is the last completed step. execution values: schemas/iteration.md. Final status rules: references/quality-gates.md (Iteration status). On close, set completed to the date and freeze dossier-ITER-NN.md. -->

## Step log

| Step | Name | Completed | Note |
|---|---|---|---|
| 1 | Load configuration | 2026-01-31 | <config file or defaults> |
| 2 | Intake | 2026-01-31 | <item version read> |

## Agent log

| Agent | Attempt | Status | Staging file | Note |
|---|---|---|---|---|
| problem | 1 | dispatched | [staging/problem.md](staging/problem.md) | |

## Gate results

<!-- Criteria: references/quality-gates.md. One row per gate once step 15 ran. -->

| Gate | Result | Note |
|---|---|---|
| QG-01 | passed | |

## Waivers

<!-- One bullet per waived gate: gate, reason, who authorized it. "None." when empty. -->

None.

## Limitations

<!-- Failed or unavailable perspectives, sequential execution, unreachable sources. "None." when empty. -->

None.
