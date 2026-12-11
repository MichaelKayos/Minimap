---
id: ITER-01
type: iteration
title: "Iteration ITER-01: Offline mode for boards"
status: completed-with-limitations
mode: standard
started: 2026-03-10
completed: 2026-03-12
item_ref: backlog/epics/tb-142-offline-mode.md
repository_commit: 4f2a9c1
current_step: 16
agents_planned:
  - problem
  - solutions
  - product-fit
  - feasibility
  - ux
  - risk
  - market
  - value
  - review
agents_completed:
  - problem
  - solutions
  - product-fit
  - feasibility
  - ux
  - risk
  - market
  - review
agents_failed:
  - value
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
gates_failed: []
gates_waived:
  - QG-03
execution: parallel
run_id: 2026-03-10T08:52Z-7c1e
heartbeat: 2026-03-12T16:40:00Z
attended: true
previous_iteration: none
config_file: .claude/feature-research.config.yaml
tags:
  - fictional-example
---

# Iteration ITER-01: Offline mode for boards

## Step log

| Step | Name | Completed | Note |
|---|---|---|---|
| 1 | Load configuration | 2026-03-10 | config .claude/feature-research.config.yaml; attended; python 3.12 found; adapter markdown-file |
| 2 | Intake | 2026-03-10 | backlog/epics/tb-142-offline-mode.md read at 9c41d07; new folder tb-142-offline-mode-for-boards; no earlier iteration, mode standard |
| 3 | Load previous state | 2026-03-10 | no previous iteration |
| 4 | Product context | 2026-03-10 | main at 4f2a9c1, clean; snapshot cache released (tag v2.8.0); E-001 to E-003 minted; no existing research |
| 5 | Frame the research | 2026-03-10 | assumptions A-01 to A-05; market triggered: the epic claims parity ("Competitors already have it."); no new category, no regulation; value triggered: the epic states a business goal (churn, renewals); the epic's churn and parity sentences are the author's beliefs, used as research questions, not as evidence |
| 6 | Dispatch perspectives | 2026-03-10 | eight perspectives, max 4 in parallel, read-only tool sets; review queued for step 10 |
| 7 | Independent research | 2026-03-11 | seven complete; value failed on attempt 1 and on the retry (attempt 2, narrowed to Q-value-01): no authorized source |
| 8 | Merge | 2026-03-11 | E-004 to E-013 minted; social repost E-007 recorded as duplicate of E-004; market's two candidates deduplicated by origin_key into E-009 and E-010; F-001 to F-016 (every staging finding merged; the review finding went to Contradictions; the market file's parity finding merged into F-004 and F-005, its lost-deals search into F-015); A-06 added from the value file, market's new viability assumption merged into it; A-07 added from the ux file; A-04's evidence level some, not strong: revocation unknown |
| 9 | Contradictions | 2026-03-11 | three entries: parity claim of the epic, viewing vs editing, no network vs weak network |
| 10 | Critical review and follow-up | 2026-03-12 | review blocked on F-009; FU-01 answered by feasibility in follow-up round 1; F-003 and F-004 revised; approved in round 1 |
| 11 | Opportunity tree, assumptions, experiments | 2026-03-12 | O-01, O-02, baseline with cited cost (E-005); leading candidate read-only mobile; EXP-01 (A-01, desirability), EXP-02 (A-03, medium importance, cheap), EXP-03 (A-07, usability), EXP-04 (A-04, ethical); one assumption kind per experiment |
| 12 | Scope and stories | 2026-03-12 | first slice read-only mobile; success threshold left to the product owner; STORY-01 to STORY-04 (STORY-04 instrumentation) |
| 13 | Recommendation | 2026-03-12 | reshape, medium, decision table row 3 (row 2 fails on value evidence, A-01 testable and the leading candidate); earlier research-more 0; scope and stories already match the reshape |
| 14 | Write-back | 2026-03-12 | mode ask; the user asked for the text only; writeback proposed |
| 15 | Validate | 2026-03-12 | validator exit 0; QG-03 waived (triggered perspective value failed) |
| 16 | Close | 2026-03-12 | dossier frozen to dossier-ITER-01.md; summary given |

## Agent log

| Agent | Attempt | Status | Staging file | Note |
|---|---|---|---|---|
| problem | 1 | complete | [staging/problem.md](staging/problem.md) | |
| solutions | 1 | complete | [staging/solutions.md](staging/solutions.md) | |
| product-fit | 1 | complete | [staging/product-fit.md](staging/product-fit.md) | |
| feasibility | 2 | complete | [staging/feasibility.md](staging/feasibility.md) | attempt 2 is follow-up round 1 (FU-01) |
| ux | 1 | complete | [staging/ux.md](staging/ux.md) | |
| risk | 1 | complete | [staging/risk.md](staging/risk.md) | |
| market | 1 | complete | [staging/market.md](staging/market.md) | triggered by the epic's parity claim |
| value | 2 | failed | [staging/value.md](staging/value.md) | retry narrowed to Q-value-01; CRM and support desk not authorized |
| review | 2 | complete | [staging/review.md](staging/review.md) | attempt 2 is follow-up round 1 |

## Gate results

| Gate | Result | Note |
|---|---|---|
| QG-01 | passed | intake.md: item_ref, item_version 9c41d07, read_on; body verbatim |
| QG-02 | passed | dossier Product context: main at 4f2a9c1; snapshot released with tag basis; two capabilities not-present with search basis |
| QG-03 | waived | value (triggered) failed twice; see Waivers; market (triggered) complete |
| QG-04 | passed | every claim tagged and cited or [unknown]; validator: citations resolve |
| QG-05 | passed | Framing names no solution in problem, users, outcome; tree has two alternatives and the baseline per opportunity |
| QG-06 | passed | E-007 duplicate_of E-004; F-001 counts 3 origins |
| QG-07 | passed | three entries in Contradictions, one competing explanation for F-001 |
| QG-08 | passed | high importance below strong: A-01 has EXP-01, A-07 has EXP-03, A-04 has EXP-04; A-03 (medium) has EXP-02; A-06 medium with reason |
| QG-09 | passed | Recommendation names row 3, inputs, change conditions, reshape proposal |
| QG-10 | passed | four stories and four experiments linked, all requires_po_review true |
| QG-11 | passed | attended run; writeback proposed; user instruction quoted; epic file unchanged (re-read at 9c41d07) |
| QG-12 | passed | validator exit 0, no warnings |

## Waivers

- QG-03: the triggered value perspective failed twice because the CRM and support desk were not authorized and no public source exists; the value area is disclosed as not covered and the open question Q-value-01 asks for the data. Authorized by the research lead under quality.allow_waivers.

## Limitations

- value failed twice: business value [unknown].
- iOS not inspected; support desk not searched.
