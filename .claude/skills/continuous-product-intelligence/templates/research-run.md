---
id: RUN-YYYYMMDD-NN
type: research-run
title: Research run YYYY-MM-DD
status: in-progress
mode: incremental
depth: standard
started: YYYY-MM-DD
completed: none
previous_run: none
baseline: none
window_start: none
window_end: YYYY-MM-DD
focus: none
execution: parallel-subagents
current_step: 2
agents_planned:
  - market
  - competitive
  - voc
  - capability
  - opportunity
  - review
agents_completed: []
agents_failed: []
agents_unavailable: []
agents_carried_forward: []
gates_passed: []
gates_failed: []
gates_waived: []
config_file: product.config.yaml
budget: unknown
tags: []
---

# RUN-YYYYMMDD-NN Research run YYYY-MM-DD

## Objectives and questions

- [fact] Two to five sentences: what this run must find out and why.

### competitive

1. Q-competitive-01 [unknown] Which capabilities did known competitors release since the window start?

### Revalidation queue

| Evidence | Area | Due since | Perspective |
|---|---|---|---|
| [[EV-NNNN]] | competitor_capability | YYYY-MM-DD | competitive |

- [fact] Due items deferred to a later run: 0.

## Scope and time window

- [fact] Window, focus, perspectives planned with their M/T/F reason, perspectives carried forward or unavailable with reason, budget, sources in scope and excluded.

## Weights

- [fact] Defaults of prioritization-framework §2.

## Product changes

- [fact] [[CAP-NNNN]] proposed-in-pr → released; basis: release tag, PR or commit; affected gaps [[GAP-NNNN]].

## Merge map

- VOC-F001 -> UP-NNNN (new) | kind user-problem | tag [user-statement] | evidence EV-NNNN | confidence medium
- VOC-E001 -> EV-NNNN (new)

## Contradictions

- [unknown] none found

## Open questions

- [unknown] none recorded

## Step log

- YYYY-MM-DD step 2 determine mode: incremental, standard depth; no previous completed run found.
- YYYY-MM-DD step 18 reassess gaps: 6 checked; wrote GAP-0003, GAP-0007, GAP-0012.

## Agent log

- YYYY-MM-DD voc dispatched attempt 1
- YYYY-MM-DD voc attempt 1: complete, staging [[STG-RUN-YYYYMMDD-NN-voc]].

## Gate results

| Gate | Result | Note |
|---|---|---|
| QG-01 | pass | Baseline [[PB-YYYYMMDD-NN]] names commit and release. |

## Waivers

- [unknown] none

## Limitations

- [unknown] none recorded
