---
id: STG-ITER-01-feasibility
type: staging
title: "Staging ITER-01: feasibility"
status: complete
agent: feasibility
iteration: ITER-01
attempt: 2
tags: []
---

# Staging ITER-01: feasibility

## Scope covered

- Questions: Q-feasibility-01, Q-feasibility-02
- Queries:
  - Q-feasibility-01 | repository | apps/mobile/src/cache/board-snapshot.ts@4f2a9c1 | 2026-03-10 | read 1, relevant 1 | answered
  - Q-feasibility-02 | repository | packages/sync/src/apply-ops.ts@4f2a9c1 | 2026-03-10 | read 1, relevant 1 | answered
  - Q-feasibility-02 | repository | rg -i "offline|queue|conflict|navigator.onLine|NetInfo" at 4f2a9c1 | 2026-03-10 | read 9, relevant 0 | no result
  - Q-feasibility-02 | repository | git log --oneline -- packages/sync at 4f2a9c1 (comparable past change) | 2026-03-10 | read 40, relevant 0 | no result
- Sources read: register blocks E-001, E-002; the web app's service worker (assets only); CHANGELOG.md
- Negative results: no offline operation queue, no conflict detection, no data cache in web or desktop; no comparable past change to base an effort size on
- Stop: answered, 8 of 25 searches

## Findings

### FEASIBILITY-F01 Read-only offline viewing can reuse the snapshot cache
- kind: feasibility
- statement: [inference] Because the mobile app already persists recently opened boards (E-001) and the sync layer is only needed to apply changes (E-002), showing those boards read-only while offline needs no change to the sync layer.
- evidence: E-001, E-002
- confidence: high
- notes: answers: Q-feasibility-01; touches the mobile app's load path only; web and desktop have no data cache

### FEASIBILITY-F02 The sync layer applies changes last-write-wins
- kind: feasibility
- statement: [fact] The sync layer applies each operation last-write-wins on arrival and has no offline queue or conflict detection.
- evidence: E-002
- confidence: high
- notes: answers: Q-feasibility-02; any offline editing needs a queue and a conflict policy first

### FEASIBILITY-F03 Full offline editing on all clients is a large change
- kind: feasibility
- statement: [inference] Full offline editing on web, desktop and mobile needs an offline queue, a conflict policy and a data cache on two clients that have none; feasibility risk for the full scope is high.
- evidence: E-001, E-002
- confidence: medium
- notes: answers: Q-feasibility-02; related: FEASIBILITY-F02; effort size unknown, no comparable change in the repository history

## Evidence candidates

None; the findings cite register blocks the lead minted in step 4.

## Assumptions spotted

- [hypothesis] new: Read-only offline viewing on mobile can reuse the snapshot without a sync-layer change - kind: feasibility - importance: high - evidence: some
- [hypothesis] new: Status changes made offline can be queued and applied later without losing a concurrent change - kind: feasibility - importance: medium - evidence: none

## Open questions

- Which boards and which card fields does the snapshot hold? - would be answered by: re-reading board-snapshot.ts

## Sources unavailable

None.

## Follow-up round 1

- Queries:
  - FU-01 | repository | apps/mobile/src/cache/board-snapshot.ts@4f2a9c1, saveSnapshot and its tests | 2026-03-12 | read 2, relevant 1 | answered

### FEASIBILITY-F04 The snapshot holds full card data for the last ten boards
- kind: feasibility
- statement: [fact] The snapshot stores the full card data (title, description, status, assignee, due date) of the ten most recently opened boards, refreshed on every open; comments and attachments are not in it.
- evidence: E-001
- confidence: high
- notes: answers: FU-01; related: FEASIBILITY-F01

- [hypothesis] new: Read-only offline viewing on mobile can reuse the snapshot without a sync-layer change - kind: feasibility - importance: high - evidence: strong
