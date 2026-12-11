---
id: RUN-20261001-01-opportunity-inventory
type: report
title: Opportunity inventory RUN-20261001-01
status: final
report_kind: opportunity-inventory
run: "[[RUN-20261001-01]]"
created: 2026-10-02
tags: []
---

# RUN-20261001-01-opportunity-inventory Opportunity inventory

Run [[RUN-20261001-01]] · ranked by priority class, then attractiveness. Effort is shown separately and does not change the rank. Not reassessed at light depth; rows carried forward from [[RUN-20260901-01]].

## Ranked opportunities

| Rank | Opportunity | Title | Priority class | Attractiveness | Confidence | Alignment | Effort | Problems | Status | Delta | Rationale |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | [[OPP-0002]] | Deadlines visible where teams plan their day | monitor | medium | medium | strong | unknown | [[UP-0002]] | identified | new | [inference] Carried forward; PR 212 ([[EV-0014]]) may move it to in-delivery at the next standard run. |
| 2 | [[OPP-0001]] | Teams keep time-bound commitments without manual bookkeeping | monitor | medium | medium | strong | unknown | [[UP-0001]], [[UP-0002]] | identified | new | [inference] Carried forward. |

## Opportunity tree

- [fact] Outcome: teams keep time-bound commitments
  - [[OPP-0001]] Teams keep time-bound commitments without manual bookkeeping
    - [[OPP-0002]] Deadlines visible where teams plan their day
      - [hypothesis] Two-way calendar sync, proposed in PR 212 (unvalidated with users)
        - [recommendation] Test with teams from issue 188 once a build exists
    - [fact] Recurring cards, released in 2.4.0 ([[EV-0013]])
      - [recommendation] Confirm with users that [[UP-0001]] is addressed

## Unattached opportunities

- [fact] none: both opportunities sit under the outcome above.

## Tree changes since the previous run

- [fact] No opportunity moved. The solution option "recurring cards" is now released ([[EV-0013]]), and "two-way calendar sync" is proposed in PR 212 ([[EV-0014]]); both stay unvalidated with users.

## Recently closed

- [fact] none
