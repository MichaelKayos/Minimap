---
id: RUN-20260901-01-quality-report
type: report
title: Research quality and coverage report RUN-20260901-01
status: final
report_kind: quality-report
run: "[[RUN-20260901-01]]"
created: 2026-09-02
tags: []
---

# RUN-20260901-01-quality-report Research quality and coverage report

Run [[RUN-20260901-01]] · mode: baseline · depth: standard · run status: completed

## Execution type

- [fact] Execution: parallel-subagents. Each perspective ran as its own subagent with a fresh context; review ran after all others were complete.

## Subagent execution status

| Agent | Planned as | Result | Attempts | Staging | Note |
|---|---|---|---|---|---|
| strategy | mandatory | complete | 1 | [[STG-RUN-20260901-01-strategy]] | |
| market | mandatory | complete | 1 | [[STG-RUN-20260901-01-market]] | |
| competitive | mandatory | complete | 1 | [[STG-RUN-20260901-01-competitive]] | |
| voc | mandatory | complete | 1 | [[STG-RUN-20260901-01-voc]] | |
| ux | mandatory | complete | 1 | [[STG-RUN-20260901-01-ux]] | |
| capability | mandatory | complete | 1 | [[STG-RUN-20260901-01-capability]] | |
| engineering | mandatory | complete | 1 | [[STG-RUN-20260901-01-engineering]] | |
| security | mandatory | complete | 1 | [[STG-RUN-20260901-01-security]] | |
| business | mandatory | complete | 1 | [[STG-RUN-20260901-01-business]] | |
| opportunity | mandatory | complete | 1 | [[STG-RUN-20260901-01-opportunity]] | |
| review | mandatory | complete | 1 | [[STG-RUN-20260901-01-review]] | |

Result values: complete, failed, unavailable, carried-forward.

## Coverage

| Area | Covered | Depth | Gaps in coverage |
|---|---|---|---|
| Competitors | 2 of 2 known | standard | none |
| Capabilities | 4 of 4 | standard | none |
| User signals | forum, issue tracker, feedback portal, review site, first-party research | standard | English only |
| Market | 1 source | light | single secondary source |

## Sources investigated

| Source type | Count | Examples |
|---|---|---|
| first-party-docs | 3 | [[EV-0001]], [[EV-0002]], [[EV-0003]] |
| source-code | 1 | [[EV-0004]] |
| community-discussion | 2 | [[EV-0005]], [[EV-0012]] |
| independent-review | 1 | [[EV-0006]] |
| issue-tracker | 1 | [[EV-0007]] |
| interview | 1 | [[EV-0008]] |
| survey | 1 | [[EV-0009]] |
| first-party-feedback | 1 | [[EV-0010]] |
| market-analysis | 1 | [[EV-0011]] |

## Sources unavailable

- [fact] none

## Evidence freshness

| Area | Freshness limit (days) | Evidence within limit | Stale evidence | Revalidated this run |
|---|---|---|---|---|
| competitor_capability | 90 | 4 | 0 | 0 |
| user_signal | 180 | 6 | 0 | 0 |
| market | 180 | 1 | 0 | 0 |

## Evidence quality

- [fact] 12 evidence notes, 11 distinct origins: [[EV-0006]] is a duplicate of [[EV-0005]] (same origin_key) and counts once. Three perspectives (strategy, capability, engineering) found the same docs page; it was minted once as [[EV-0001]].
- [fact] Findings on a single origin: [[UP-0001]], [[UP-0003]], [[MS-0001]].

## Contradictions

| Contradiction | Items | Resolution |
|---|---|---|
| [observation] Interview reports no signal on site; survey reports connectivity for most field users | [[UP-0003]], [[EV-0008]], [[EV-0009]] | open question; [[REC-0001]] proposes validation |

## Untrusted content

- [fact] none: no source contained text addressed to AI agents.

## Sensitive findings

- [fact] 0 sensitive findings withheld; reported to the user privately.

## Decisions awaiting the product owner

| Item | Kind | Open since | Age (runs) |
|---|---|---|---|
| [[DEC-0001]] | proposed decision | [[RUN-20260901-01]] | 0 |
| [[REC-0001]] | recommendation | [[RUN-20260901-01]] | 0 |
| [[BLC-0001]] | backlog candidate | [[RUN-20260901-01]] | 0 |

## Unresolved questions

- [unknown] Share of field users without connectivity; problem behind [[FR-0002]].

## Quality gates

| Gate | Name | Result | Note |
|---|---|---|---|
| QG-01 | Baseline current and traceable | pass | |
| QG-02 | Mandatory perspectives covered or marked unavailable | pass | |
| QG-03 | Findings have evidence | pass | |
| QG-04 | Sources and publication dates traceable | pass | |
| QG-05 | Competitor capabilities assessed consistently | pass | |
| QG-06 | Released vs planned distinguished | pass | |
| QG-07 | Problems separated from solutions | pass | |
| QG-08 | Findings deduplicated | pass | |
| QG-09 | Historical IDs preserved | pass | |
| QG-10 | Contradictory evidence documented | pass | |
| QG-11 | Uncertainty explicit | pass | |
| QG-12 | Recommendations strategically aligned | pass | |
| QG-13 | Priorities explainable | pass | |
| QG-14 | Deltas complete | pass | |
| QG-15 | No invented facts | pass | |
| QG-16 | Backlog items linked to evidence | pass | |
| QG-17 | Frontmatter valid | pass | |
| QG-18 | Links resolve | pass | |
| QG-19 | Historical snapshots preserved | pass | |

Result values: pass, fail, waived.

## Correction passes

- [fact] none needed

## Limitations

- [fact] English sources only; no analytics; Tallyboard pricing undocumented.

## Recommended follow-up research

- [recommendation] Revalidate [[MS-0001]] with a second independent source; check whether [[CMP-0001]] ships offline mode.
