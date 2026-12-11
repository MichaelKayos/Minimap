---
id: RUN-20261001-01-delta-report
type: report
title: Delta report RUN-20261001-01
status: final
report_kind: delta-report
run: "[[RUN-20261001-01]]"
created: 2026-10-02
tags: []
---

# RUN-20261001-01-delta-report Delta report

Run [[RUN-20261001-01]] compared with: [[RUN-20260901-01]] · baseline [[PB-20261001-01]] compared with: [[PB-20260901-01]]

## Comparison basis

- [fact] Previous completed run [[RUN-20260901-01]] and its snapshot [[SNAP-RUN-20260901-01]]; baselines [[PB-20260901-01]] → [[PB-20261001-01]]; window 2026-09-01 to 2026-10-01. Mechanical draft from `generate-delta.py diff`, classes and causes confirmed by the lead.
- [fact] The mechanical draft and the declared classes agree for every entity. Where an entity both gained a new independent origin and changed its state ([[CAP-0002]], [[CAP-0003]], [[CAP-0004]], [[CMP-0001]]), the precedence `strengthened` > `changed` applies; the state change is named as "also changed" in the History line and listed under Product changes and Competitor state changes below. [[GAP-0002]] stays `changed`: its new evidence ([[EV-0014]]) documents a fix in progress, not more support for the gap.

## What was checked

- [fact] Perspectives run: competitive, market (fired by a competitor-move), capability, review. voc failed twice (forum HTTP 503, issue tracker HTTP 429). Carried forward: strategy, ux, engineering, security, business, opportunity. Window 2026-09-01 to 2026-10-01; 29 items reviewed per the staging search logs (0 for voc); [[EV-0002]] and [[EV-0004]] rechecked, unchanged.

## Summary of change

- [fact] new 4 (3 evidence, 1 market signal); strengthened 5 (1 competitor, 3 capabilities, 1 gap); changed 1 (gap); resolved 1 (gap); unchanged 5 (1 competitor, 1 capability, 2 evidence, 1 market signal); not reviewed 22.

## Significant changes

- [fact] resolved (internal): [[GAP-0001]], recurring cards released in 2.4.0 ([[EV-0013]]).
- [fact] changed (internal): [[GAP-0002]] open → in-progress, calendar sync in open PR 212, not released ([[EV-0014]]).
- [fact] strengthened (external): [[GAP-0003]] and [[CAP-0004]], Kanbanly shipped mobile offline mode ([[EV-0015]]); priority unchanged (needs-validation).
- [fact] new (external): [[MS-0002]] competitor-move on offline access ([[EV-0015]]).

## Product changes

| Capability | Previous release status | Current release status | Basis |
|---|---|---|---|
| [[CAP-0002]] | missing | released | Release notes 2.4.0 ([[EV-0013]]) |
| [[CAP-0003]] | missing | proposed-in-pr | Open PR 212 ([[EV-0014]]) |

## Competitor state changes

| Competitor | Capability | Previous state | Current state | Evidence |
|---|---|---|---|---|
| [[CMP-0001]] | [[CAP-0004]] | planned | partially-available | [[EV-0015]] |

## New

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|
| [[MS-0002]] | market-signal | Direct competitor ships mobile offline mode | external | [fact] Kanbanly 7.0 release notes ([[EV-0015]]). |
| [[EV-0013]] | evidence | Tallyboard 2.4.0 release notes | internal | [fact] Product release inside the window. |
| [[EV-0014]] | evidence | Tallyboard pull request 212 | internal | [fact] PR opened 2026-09-15. |
| [[EV-0015]] | evidence | Kanbanly 7.0 release notes | external | [fact] Competitor release 2026-09-18. |

## Changed

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|
| [[GAP-0002]] | gap | No calendar sync | internal | [fact] Status open → in-progress because of open PR 212; not released ([[EV-0014]]). |

## Strengthened

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|
| [[CAP-0002]] | capability | Recurring tasks | internal | [fact] New origin: release notes 2.4.0 ([[EV-0013]]); also changed: product missing → released. |
| [[CAP-0003]] | capability | Calendar sync | internal | [fact] New origin: PR 212 ([[EV-0014]]); also changed: product missing → proposed-in-pr. |
| [[CAP-0004]] | capability | Offline access | external | [fact] New origin: Kanbanly 7.0 release notes ([[EV-0015]]); also changed: [[CMP-0001]] planned → partially-available. |
| [[CMP-0001]] | competitor | Kanbanly | external | [fact] New origin: 7.0 release notes ([[EV-0015]]); also changed: last release seen 6.2 → 7.0. |
| [[GAP-0003]] | gap | No offline access | external | [fact] A direct competitor shipped the capability ([[EV-0015]]): a new origin for the market expectation. Scores unchanged. |

## Weakened

- [fact] none

## Resolved

| ID | Type | Title | Cause | Explanation |
|---|---|---|---|---|
| [[GAP-0001]] | gap | No recurring tasks | internal | [fact] Released in 2.4.0; resolved_by set ([[EV-0013]]). |

## Reopened

- [fact] none

## Outdated

- [fact] none

## Superseded

- [fact] none

## No longer relevant

- [fact] none

## Requires validation

- [fact] none set this run. [[UP-0001]] likely addressed by 2.4.0 but not re-checked with users (voc failed); due in the next run.

## Unchanged

- [fact] Reviewed without change: [[CMP-0002]], [[CAP-0001]], [[EV-0002]], [[EV-0004]] (rechecked), [[MS-0001]] (market found no second independent source in the window).

## Priority changes

- [fact] No priority class, attractiveness or score changed. [[GAP-0003]] stays needs-validation: [[EV-0015]] does not raise competitive_urgency above 1, because no user evidence shows users comparing or switching on offline access, and the unresolved contradiction ([[EV-0009]]) keeps confidence low.

## Not reviewed this run

| ID | Type | Title | Last run | Last reviewed | Reason |
|---|---|---|---|---|---|
| [[UP-0001]] | user-problem | Repeating chores are re-created by hand every week | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[UP-0002]] | user-problem | Deadlines slip because due dates live only on the board | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[UP-0003]] | user-problem | Field staff cannot update the board without a connection | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[FR-0001]] | feature-request | Two-way calendar sync | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[FR-0002]] | feature-request | Time tracking with invoice export | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[OPP-0001]] | opportunity | Teams keep time-bound commitments without manual bookkeeping | [[RUN-20260901-01]] | 2026-09-02 | Perspective carried forward |
| [[OPP-0002]] | opportunity | Deadlines visible where teams plan their day | [[RUN-20260901-01]] | 2026-09-02 | Perspective carried forward |
| [[SEG-0001]] | segment | Small operations teams | [[RUN-20260901-01]] | 2026-09-02 | Perspective carried forward |
| [[SEG-0002]] | segment | Field service coordinator | [[RUN-20260901-01]] | 2026-09-02 | Perspective carried forward |
| [[REC-0001]] | recommendation | Validate offline needs of field coordinators before scoping | [[RUN-20260901-01]] | 2026-09-02 | No new recommendation work at light depth |
| [[BLC-0001]] | backlog-candidate | Discovery spike on offline needs of field coordinators | [[RUN-20260901-01]] | 2026-09-02 | No new recommendation work at light depth |
| [[DEC-0001]] | decision | Scope of offline access for 2027 | [[RUN-20260901-01]] | 2026-09-02 | No decision recorded |
| [[EV-0001]] | evidence | Tallyboard help center: boards and cards (v2.3) | [[RUN-20260901-01]] | 2026-09-02 | Not due |
| [[EV-0003]] | evidence | Kanbanly public roadmap: offline mode | [[RUN-20260901-01]] | 2026-09-02 | Superseded in substance by [[EV-0015]]; kept |
| [[EV-0005]] | evidence | Community forum: re-creating weekly chores by hand | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[EV-0006]] | evidence | Review site: quote of the forum post | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[EV-0007]] | evidence | Tallyboard issue 188 | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[EV-0008]] | evidence | Interview notes: field service coordinator 03 | [[RUN-20260901-01]] | 2026-09-02 | Perspective carried forward |
| [[EV-0009]] | evidence | Customer survey Q3 2026 | [[RUN-20260901-01]] | 2026-09-02 | Perspective carried forward |
| [[EV-0010]] | evidence | Feedback portal: time tracking with invoicing | [[RUN-20260901-01]] | 2026-09-02 | voc failed |
| [[EV-0011]] | evidence | Market analysis: field teams expect offline-capable work apps | [[RUN-20260901-01]] | 2026-09-02 | Perspective carried forward |
| [[EV-0012]] | evidence | Community forum: deadlines kept in a separate calendar | [[RUN-20260901-01]] | 2026-09-02 | voc failed |

## Corrections to earlier runs

- [fact] none
