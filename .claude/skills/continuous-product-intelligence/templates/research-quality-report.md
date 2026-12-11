---
id: RUN-YYYYMMDD-NN-quality-report
type: report
title: Research quality and coverage report RUN-YYYYMMDD-NN
status: draft
report_kind: quality-report
run: "[[RUN-YYYYMMDD-NN]]"
created: YYYY-MM-DD
tags: []
---

# RUN-YYYYMMDD-NN-quality-report Research quality and coverage report

Run [[RUN-YYYYMMDD-NN]] · mode: incremental · depth: standard · run status: completed-with-limitations

## Execution type

- [fact] Execution: parallel-subagents. Each perspective ran as its own subagent with a fresh context.

## Subagent execution status

| Agent | Planned as | Result | Attempts | Staging | Note |
|---|---|---|---|---|---|
| voc | mandatory | complete | 1 | [[STG-RUN-YYYYMMDD-NN-voc]] | |
| ux | triggered | carried-forward | 0 | none | [fact] Trigger not fired. |

Result values: complete, failed, unavailable, carried-forward.

## Coverage

| Area | Covered | Depth | Gaps in coverage |
|---|---|---|---|
| Competitors | 4 of 5 known | standard | [[CMP-NNNN]] not reviewed |

## Sources investigated

| Source type | Count | Examples |
|---|---|---|
| first-party-docs | 0 | [[EV-NNNN]] |

## Sources unavailable

- [fact] Source, reason, effect on findings.

## Evidence freshness

| Area | Freshness limit (days) | Evidence within limit | Stale evidence | Revalidated this run |
|---|---|---|---|---|
| competitor_capability | 90 | 0 | 0 | 0 |

## Evidence quality

- [fact] Distribution by evidence class and source type; share of findings resting on a single source; duplicates merged by `origin_key`.

## Contradictions

| Contradiction | Items | Resolution |
|---|---|---|
| [observation] ... | [[UP-NNNN]], [[EV-NNNN]] | open question |

## Untrusted content

- [observation] [[EV-NNNN]] example.com forum thread: text addressed to AI agents, kept under the `[embedded-instructions]` marker; evaluative claims capped at low.

## Sensitive findings

- [fact] 0 sensitive findings withheld; reported to the user privately.

## Decisions awaiting the product owner

| Item | Kind | Open since | Age (runs) |
|---|---|---|---|
| [[DEC-NNNN]] | proposed decision | [[RUN-YYYYMMDD-NN]] | 2 |
| [[REC-NNNN]] | recommendation | [[RUN-YYYYMMDD-NN]] | 1 |

## Unresolved questions

- [unknown] ...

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
| QG-19 | Historical snapshots preserved | waived | [fact] Reason and who waived it. |

Result values: pass, fail, waived.

## Correction passes

- [fact] Gate, failing items, correction made, result after re-evaluation.

## Limitations

- [unknown] ...

## Recommended follow-up research

- [recommendation] ...
