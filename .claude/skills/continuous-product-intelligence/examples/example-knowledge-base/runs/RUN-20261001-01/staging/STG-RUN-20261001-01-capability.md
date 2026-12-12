---
id: STG-RUN-20261001-01-capability
type: staging
title: Capability and Functional Coverage
status: complete
agent: capability
run: "[[RUN-20261001-01]]"
attempt: 1
sources_unavailable: []
tags: []
---

# STG-RUN-20261001-01-capability Capability and Functional Coverage

## Scope covered

Questions: Q-capability-01
Window: 2026-09-01 to 2026-10-01. Languages: en.

| # | Question | Channel / source | Query or path | Date | Reviewed | Relevant | Stop | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Q-capability-01 | example.com/tallyboard/releases | 2.4.0 release notes | 2026-10-01 | 1 | 1 | answered |  |
| 2 | Q-capability-01 | example.com/tallyboard/tallyboard/pulls | is:pr updated:>=2026-09-01 | 2026-10-01 | 6 | 1 | answered | PR 212 open |

## Findings

### CAPABILITY-F001 Recurring tasks released in 2.4.0
- kind: capability
- statement: [fact] Recurring cards are released in 2.4.0 (2026-09-24).
- maps_to: CAP-0002
- evidence: CAPABILITY-E001
- confidence: high
- notes: Affects GAP-0001.

### CAPABILITY-F002 Calendar sync proposed in open PR 212
- kind: capability
- statement: [fact] Two-way calendar sync is proposed in PR 212, open and not merged.
- maps_to: CAP-0003
- evidence: CAPABILITY-E002
- confidence: high
- notes: Not released; affects GAP-0002.

## Evidence candidates

### CAPABILITY-E001
- source_url: https://example.com/tallyboard/releases/2.4.0
- title: Tallyboard 2.4.0 release notes
- source_type: release-notes
- publisher: Tallyboard
- author: unknown
- published: 2026-09-24
- retrieved: 2026-10-01
- subjects: PB-20261001-01 | CAP-0002
- product_version: 2.4.0
- evidence_class: verified-fact
- confidence: high
- origin_key: https://example.com/tallyboard/releases/2.4.0
- observed: New: recurring cards. Repeat a card daily, weekly, monthly or on chosen weekdays.
- interpretation: Recurring cards released in 2.4.0.
- limitations: No usage data.

### CAPABILITY-E002
- source_url: https://example.com/tallyboard/tallyboard/pull/212
- title: Tallyboard pull request 212: two-way calendar sync
- source_type: source-code
- publisher: Tallyboard repository
- author: unknown
- published: 2026-09-15
- retrieved: 2026-10-01
- subjects: PB-20261001-01 | CAP-0003
- product_version: main
- evidence_class: verified-fact
- confidence: high
- origin_key: https://example.com/tallyboard/tallyboard/pull/212
- observed: Open pull request 'Two-way calendar sync (CalDAV)'; state: open; not merged.
- interpretation: Proposed in a PR; not released.
- limitations: May change or be closed.

## Open questions

- [unknown] none

## Sources unavailable

- [fact] none
