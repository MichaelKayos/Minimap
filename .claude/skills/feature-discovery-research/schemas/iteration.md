# Schema: iteration

Frontmatter of the iteration manifest `iterations/ITER-NN/ITER-NN.md`. Contract: [`../references/research-record.md`](../references/research-record.md#8-iterations-and-resumption). Gates: [`../references/quality-gates.md`](../references/quality-gates.md). Body: [`../templates/iteration.md`](../templates/iteration.md).

Location in the item folder: `iterations/<ITER>/`. Field types and the flat frontmatter subset: [`README.md`](README.md). Machine-readable source: [`registry.json`](registry.json).

ID rule: `id` matches `^ITER-\d{2}$`.

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | ITER-NN, equal to the folder and file name. |
| type | string | yes | The literal type name of this file. |
| title | string | yes | Human-readable title. |
| status | status | yes | Lifecycle state, one value of the status list below. |
| mode | enum:mode | yes | Mode of this run. |
| started | date | yes | Date the iteration started. |
| completed | date-or-none | yes | Date the iteration closed, or none while it runs. |
| item_ref | string | yes | Reference of the item, equal to the intake's: a tracker key such as `TB-142` or `"example-org/tallyboard#142"` (double-quoted because of `#`), or for `markdown-file` the repo-relative path of the item file, such as `backlog/epics/tb-142-offline-mode.md`. |
| repository_commit | string | yes | Commit of the product repository inspected, or unknown. |
| current_step | int | yes | Last completed SOP step, 0 to 16. |
| agents_planned | string-list | yes | Agent keys planned for this run. |
| agents_completed | string-list | yes | Agent keys whose staging file is complete. |
| agents_failed | string-list | yes | Agent keys that failed twice (after one retry). |
| agents_unavailable | string-list | yes | Agent keys that could not run, e.g. no source access. |
| gates_passed | string-list | yes | Quality gates passed (QG-nn). |
| gates_failed | string-list | yes | Quality gates failed and disclosed. |
| gates_waived | string-list | yes | Quality gates waived with a reason in ## Waivers. |
| execution | enum:execution | yes | parallel (real subagents, concurrently), sequential (real subagents, one at a time) or sequential-disclosed (no real subagents; disclosed in the dossier). |
| run_id | string | no | Lock: unique ID of the run that owns the iteration, written in step 2 and on every resume (e.g. 2026-03-10T09:14Z-k3f9); required while status is in-progress. |
| heartbeat | string | no | Lock: ISO date-time with zone (YYYY-MM-DDTHH:MM[:SS]Z or +HH:MM) of the owning run's last manifest update; required while status is in-progress. |
| attended | bool | no | true: a user was present to answer prompts during the run; false: unattended (Autopilot); read by QG-11. |
| previous_iteration | string | no | Previous completed iteration ITER-NN, or none. |
| config_file | string | no | Path of the configuration file read in step 1, or unknown. |
| tags | string-list | no | Free keywords for search. |

## Status lifecycle

- `in-progress`: set in step 2 together with `run_id` and `heartbeat`; `current_step` grows and `heartbeat` is refreshed after every step.
- `interrupted`: the run stopped before step 16; the next run resumes at `current_step + 1`.
- `completed`: step 16 done, all twelve gates in `gates_passed`, and `gates_failed`, `gates_waived`, `agents_failed`, `agents_unavailable` empty.
- `completed-with-limitations`: step 16 done with any failed or waived gate or any failed or unavailable perspective; the dossier's Limitations say what is missing.
- `failed`: the iteration could not produce a dossier; the reason is in `## Limitations`.

## Validation

Checked by `python scripts/validate-dossier.py <item-folder>`; codes in brackets.

- Flat frontmatter subset, required keys, enums, dates, `current_step` an integer, `attended` a bool, `heartbeat` an ISO date-time with zone such as `2026-03-10T09:14:00Z` or `2026-03-10T10:14:00+01:00` (`FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`; an unknown key is a WARN `FM_UNKNOWN_KEY`); an unreadable file is `FILE_READ`; `id` matches the folder (`ID_MISMATCH`).
- Lock: `status: in-progress` requires `run_id` and `heartbeat` (`ITER_LOCK`); at most one iteration of the item is `in-progress` or `interrupted`, checked over all iterations even with `--iteration` (`ITER_CONCURRENT`).
- `agents_*` items are agent keys and no agent is in more than one of `agents_completed`, `agents_failed`, `agents_unavailable`; in a `completed` or `completed-with-limitations` iteration `agents_planned` equals the union of those three lists (`ITER_AGENT`). `gates_*` items are QG-01 to QG-12 (`ITER_GATE`).
- `gates_waived` holds no gate of the registry's `non_waivable_gates` (QG-01, QG-04, QG-11, QG-12), and a gate of `quick_waivable_gates` (QG-08, QG-10) only in mode `quick` (`ITER_WAIVER`). The lists live in [`registry.json`](registry.json); the reasons in [`../references/quality-gates.md`](../references/quality-gates.md).
- `completed` requires all twelve gates passed and `gates_failed`, `gates_waived`, `agents_failed`, `agents_unavailable` empty (`ITER_STATUS`); otherwise the status is `completed-with-limitations`.
- `completed` and `completed-with-limitations` require the frozen `dossier-ITER-NN.md` (`ITER_FROZEN`).
- Each agent in `agents_completed` has `staging/<agent>.md` with `status: complete` (`STAGING_MISSING`, `STAGING_STATUS`); `review` is exempt while `current_step` is below 10. An agent in `agents_failed` whose staging file exists has `status: failed`, and a closed iteration has no `failed` staging file outside `agents_failed` (`STAGING_STATUS`).
- The manifest and `intake.md` exist (`FILE_MISSING`).

## Example

```yaml
---
id: ITER-01
type: iteration
title: "Iteration ITER-01: Offline mode for boards"
status: completed-with-limitations
mode: standard
started: 2026-03-10
completed: 2026-03-12
item_ref: "example-org/tallyboard#142"
repository_commit: 4f2a9c1
current_step: 16
agents_planned:
  - problem
  - solutions
  - product-fit
  - feasibility
  - ux
  - risk
  - review
agents_completed:
  - problem
  - solutions
  - product-fit
  - feasibility
  - ux
  - review
agents_failed:
  - risk
agents_unavailable: []
gates_passed:
  - QG-01
  - QG-02
  - QG-04
  - QG-05
  - QG-06
  - QG-07
  - QG-08
  - QG-09
  - QG-10
  - QG-11
  - QG-12
gates_failed:
  - QG-03
gates_waived: []
execution: parallel
run_id: 2026-03-10T09:14Z-k3f9
heartbeat: 2026-03-12T16:40:00Z
attended: true
previous_iteration: none
---
```
