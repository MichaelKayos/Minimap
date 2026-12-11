---
id: STG-ITER-01-market
type: staging
title: "Staging ITER-01: market"
status: complete
agent: market
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: market

## Scope covered

- Questions: Q-market-01, Q-market-02
- Queries:
  - Q-market-01 | first-party docs of the competitor seeds | offline viewing and editing in Example Boards and Sample Kanban, changes since 2025-03 | 2026-03-11 | read 4, relevant 2 | answered
  - Q-market-01 | open web | "task board offline mode" announcements since 2025-03 | 2026-03-11 | read 7, relevant 0 | saturated
  - Q-market-02 | open web | "lost deals offline mode task board", "field service app switch offline" | 2026-03-11 | read 8, relevant 0 | no result
- Sources read: the two vendors' help and docs pages on offline use, 15 public pages without a primary source
- Negative results: no announcement of a new or changed offline capability by another task-board product within the time window; no public source that ties lost deals, churn or renewals to missing offline access
- Stop: saturated, 6 of 25 searches

## Findings

### MARKET-F01 Parity holds for read-only viewing, not for a category shift
- kind: market-signal
- statement: [fact] The two alternatives users compare with document offline access: one read-only viewing on mobile, one full offline editing; no other product shipped or changed the capability within the time window.
- evidence: MARKET-E01, MARKET-E02
- confidence: medium
- notes: answers: Q-market-01; the vendors' claims only, the capabilities themselves are not verified; no rapid change

### MARKET-F02 No evidence that parity costs deals
- kind: market-signal
- statement: [unknown] Whether field-service prospects or customers choose an alternative because Tallyboard has no offline access could not be established from public sources.
- evidence: none
- confidence: unknown
- notes: answers: Q-market-02; searched: open web for lost deals and switching over offline access, 2026-03-11, no relevant result; the epic's parity claim stays the epic's assertion

## Evidence candidates

### MARKET-E01
- title: "Example Boards help: Using boards offline"
- source_url: https://example.com/exampleboards/help/offline
- source_type: first-party-docs
- publisher: Example Boards
- published: 2025-11-04
- retrieved: 2026-03-11
- evidence_class: verified-fact
- origin_key: https://example.com/exampleboards/help/offline
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Boards you opened in the last 7 days are available to view when you're offline in the iOS and Android apps. Editing requires a connection."
- interpretation: A direct alternative claims read-only offline viewing on mobile, not editing.
- limitations: Vendor documentation; not inspected in the product.

### MARKET-E02
- title: "Sample Kanban docs: Offline mode"
- source_url: https://example.com/samplekanban/docs/offline-mode
- source_type: first-party-docs
- publisher: Sample Kanban
- published: 2025-06-30
- retrieved: 2026-03-11
- evidence_class: verified-fact
- origin_key: https://example.com/samplekanban/docs/offline-mode
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Create, edit and move cards offline on web, desktop and mobile. Your changes sync automatically when you reconnect."
- interpretation: Another alternative claims full offline editing on all clients.
- limitations: Vendor documentation; conflict handling not described.

## Assumptions spotted

- [hypothesis] new: Field-service prospects choose an alternative because Tallyboard has no offline access - kind: viability - importance: medium - evidence: none

## Open questions

- Do lost deals or churned field-service accounts name offline access? - would be answered by: CRM lost-deal and churn notes

## Sources unavailable

- no public sources found for: Q-market-02
