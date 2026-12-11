---
id: RUN-YYYYMMDD-NN-delta-report
type: report
title: Delta report RUN-YYYYMMDD-NN
status: draft
report_kind: delta-report
run: "[[RUN-YYYYMMDD-NN]]"
created: YYYY-MM-DD
tags: []
---

# RUN-YYYYMMDD-NN-delta-report Delta report

Run [[RUN-YYYYMMDD-NN]] compared with: none · baseline [[PB-YYYYMMDD-NN]] compared with: none

## Comparison basis

- [fact] No previous run: this is a baseline run, every entity below is `new`.
- [fact] Otherwise: previous completed run, its snapshot, previous and current baseline, time window.

## What was checked

- [fact] Perspectives run and carried forward, time window, number of sources consulted, revalidation results.

## Summary of change

- [fact] Counts per delta class and per type.
- [fact] No significant change: state it here in one line when no entity is new, changed, strengthened, weakened, resolved, reopened, outdated, superseded or no-longer-relevant, and list what was checked.

## Significant changes

- [fact] The few changes that matter most for decisions, each with delta class, cause and evidence ([[GAP-NNNN]], [[EV-NNNN]]).

## Product changes

| Capability | Previous release status | Current release status | Basis |
|---|---|---|---|
| [[CAP-NNNN]] | proposed-in-pr | released | Release notes ([[EV-NNNN]]) |

## Competitor state changes

| Competitor | Capability | Previous state | Current state | Evidence |
|---|---|---|---|---|
| [[CMP-NNNN]] | [[CAP-NNNN]] | planned | available | [[EV-NNNN]] |

## New

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|
| [[GAP-NNNN]] | gap | Gap in a few words | external | [fact] Competitor release raised the expectation ([[EV-NNNN]]). |
| [[CMP-NNNN]] | competitor | Competitor name | external | [fact] Newly discovered: on the market since 2025 ([[EV-NNNN]]); not a market change of this window. |

## Changed

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## Strengthened

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## Weakened

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## Resolved

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## Reopened

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## Outdated

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## Superseded

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## No longer relevant

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## Requires validation

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|

## Unchanged

- [fact] Count per type of entities reviewed this run without change; IDs listed in the snapshot.

## Priority changes

| ID | Previous priority class | Current priority class | Cause | Explanation |
|---|---|---|---|---|
| [[OPP-NNNN]] | needs-validation | high-priority | internal | [inference] Three new independent reports raised recurrence ([[EV-NNNN]]). |

## Not reviewed this run

| ID | Type | Title | Last run | Last reviewed | Reason |
|---|---|---|---|---|---|
| [[CMP-NNNN]] | competitor | Competitor name | [[RUN-YYYYMMDD-NN]] | YYYY-MM-DD | Perspective carried forward |

## Corrections to earlier runs

- [fact] none
