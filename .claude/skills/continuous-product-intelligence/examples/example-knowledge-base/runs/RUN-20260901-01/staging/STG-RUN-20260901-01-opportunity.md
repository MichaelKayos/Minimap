---
id: STG-RUN-20260901-01-opportunity
type: staging
title: Opportunity Discovery
status: complete
agent: opportunity
run: "[[RUN-20260901-01]]"
attempt: 1
sources_unavailable: []
tags: []
---

# STG-RUN-20260901-01-opportunity Opportunity Discovery

## Scope covered

Questions: Q-opportunity-01
Window: look-back 2026-08-02 to 2026-09-01 (research.time_window_days 30); older open items read as context. Languages: en.

| # | Question | Channel / source | Query or path | Date | Reviewed | Relevant | Stop | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Q-opportunity-01 | forum, issue tracker | chores, deadlines | 2026-09-01 | 20 | 2 | answered |  |

## Findings

### OPPORTUNITY-F001 Keep time-bound commitments without bookkeeping
- kind: opportunity
- statement: [hypothesis] Re-created chores and hand-copied deadlines share one outcome: commitments kept without manual upkeep.
- maps_to: new
- evidence: OPPORTUNITY-E001, OPPORTUNITY-E002
- confidence: medium
- notes: 

### OPPORTUNITY-F002 Deadlines visible where teams plan their day
- kind: opportunity
- statement: [hypothesis] A narrower branch of OPPORTUNITY-F001 for calendar planners.
- maps_to: new
- evidence: OPPORTUNITY-E002
- confidence: medium
- notes: 

## Evidence candidates

### OPPORTUNITY-E001
- source_url: https://example.com/community/tallyboard/t/4417
- title: Community forum: re-creating weekly chores by hand
- source_type: community-discussion
- publisher: Tallyboard community forum
- author: forum user ops_lead_mara
- published: 2026-08-11
- retrieved: 2026-09-01
- subjects: PB-20260901-01 | CAP-0002
- product_version: unknown
- evidence_class: direct-user-statement
- confidence: medium
- origin_key: https://example.com/community/tallyboard/t/4417
- observed: Every Monday I re-create the same twelve cards for our cleaning rota.
- interpretation: No way to repeat cards.
- limitations: One user.

### OPPORTUNITY-E002
- source_url: https://example.com/community/tallyboard/t/4502
- title: Community forum: deadlines kept in a separate calendar
- source_type: community-discussion
- publisher: Tallyboard community forum
- author: forum user dispatch_tom
- published: 2026-08-25
- retrieved: 2026-09-01
- subjects: PB-20260901-01 | CAP-0003
- product_version: unknown
- evidence_class: direct-user-statement
- confidence: medium
- origin_key: https://example.com/community/tallyboard/t/4502
- observed: We copy every due date into the team calendar by hand. Last month two deadlines slipped.
- interpretation: Due dates only on the board get missed.
- limitations: One team.

## Open questions

- [unknown] none

## Sources unavailable

- [fact] none
