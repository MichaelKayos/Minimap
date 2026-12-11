---
id: STG-RUN-20260901-01-competitive
type: staging
title: Competitive Intelligence
status: complete
agent: competitive
run: "[[RUN-20260901-01]]"
attempt: 1
sources_unavailable: []
tags: []
---

# STG-RUN-20260901-01-competitive Competitive Intelligence

## Scope covered

Questions: Q-competitive-01
Window: look-back 2026-08-02 to 2026-09-01 (research.time_window_days 30); older open items read as context. Languages: en.

| # | Question | Channel / source | Query or path | Date | Reviewed | Relevant | Stop | Notes |
|---|---|---|---|---|---|---|---|---|
| 1 | Q-competitive-01 | config seed | Kanbanly help center, roadmap | 2026-09-01 | 9 | 2 | answered |  |
| 2 | Q-competitive-01 | web search | open source task board offline recurring | 2026-09-01 | 22 | 1 | saturated |  |

## Findings

### COMPETITIVE-F001 Kanbanly: recurring and calendar sync available, offline planned
- kind: competitor
- statement: [fact] Kanbanly offers recurring cards and two-way calendar sync; offline mode is on its roadmap.
- maps_to: new
- evidence: COMPETITIVE-E001, COMPETITIVE-E002
- confidence: high
- notes: Found in discovery, verified from first-party docs.

### COMPETITIVE-F002 StickyStack: open-source, offline, no calendar sync
- kind: competitor
- statement: [fact] StickyStack offers offline boards and recurring cards; no calendar integration.
- maps_to: new
- evidence: COMPETITIVE-E003
- confidence: high
- notes: Found in discovery.

## Evidence candidates

### COMPETITIVE-E001
- source_url: https://example.com/kanbanly/help/features
- title: Kanbanly help center: feature overview
- source_type: first-party-docs
- publisher: Kanbanly
- author: unknown
- published: 2026-08-20
- retrieved: 2026-09-01
- subjects: CMP-0001
- product_version: 6.2
- evidence_class: verified-fact
- confidence: high
- origin_key: https://example.com/kanbanly/help/features
- observed: Repeat any card daily, weekly or monthly. Two-way sync with your calendar keeps due dates and events in step.
- interpretation: Recurring cards and two-way calendar sync are available.
- limitations: First-party docs.

### COMPETITIVE-E002
- source_url: https://example.com/kanbanly/roadmap
- title: Kanbanly public roadmap: offline mode
- source_type: first-party-docs
- publisher: Kanbanly
- author: unknown
- published: 2026-08-05
- retrieved: 2026-09-01
- subjects: CMP-0001
- product_version: unknown
- evidence_class: verified-fact
- confidence: high
- origin_key: https://example.com/kanbanly/roadmap
- observed: Offline mode: In progress. Target: autumn 2026.
- interpretation: Offline mode is planned, not released.
- limitations: Roadmap states intent only.

### COMPETITIVE-E003
- source_url: https://example.com/stickystack/stickystack
- title: StickyStack repository README
- source_type: source-code
- publisher: StickyStack contributors
- author: unknown
- published: 2026-08-28
- retrieved: 2026-09-01
- subjects: CMP-0002
- product_version: 1.9.0
- evidence_class: verified-fact
- confidence: high
- origin_key: https://example.com/stickystack/stickystack
- observed: Local-first boards that work offline and sync when you reconnect. Recurring cards. No calendar integration yet.
- interpretation: Offline and recurring cards available; calendar sync not available.
- limitations: README of the default branch.

## Open questions

- [unknown] none

## Sources unavailable

- [fact] none
