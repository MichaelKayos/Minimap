---
id: STG-ITER-01-ux
type: staging
title: "Staging ITER-01: ux"
status: complete
agent: ux
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: ux

## Scope covered

- Questions: Q-ux-01, Q-ux-02 (Q-ux-03 not covered: no iOS device available)
- Queries:
  - Q-ux-01 | product inspection | Tallyboard mobile 2.8.1, Android test device, airplane mode on and off | 2026-03-11 | read 1, relevant 1 | answered
  - Q-ux-02 | repository | docs/ search "offline" OR "stale" OR "last updated" at 4f2a9c1 | 2026-03-11 | read 0, relevant 0 | no result
- Sources read: the mobile app 2.8.1 on Android; docs/
- Negative results: no UX research on offline use in docs/
- Stop: answered, 3 of 25 searches

## Findings

### UX-F01 Offline, the mobile app shows an error instead of the cached board
- kind: ux
- statement: [observation] With airplane mode on, opening a board that was viewed minutes earlier shows "Couldn't load board. Check your connection." and no content, although the snapshot exists on the device.
- evidence: UX-E01
- confidence: high
- notes: answers: Q-ux-01; reproduced three times, on cold start and on switching boards

### UX-F02 An offline board needs a visible "as of" state
- kind: ux
- statement: [unknown] Whether users need to see that an offline board may be out of date and since when, or they act on stale cards, could not be established.
- evidence: none
- confidence: unknown
- notes: answers: Q-ux-02; searched: docs/ and the inspection of 2.8.1, 2026-03-11, no relevant result; candidate for a prototype test

## Evidence candidates

### UX-E01
- title: "Product inspection: mobile app 2.8.1 offline"
- source_url: https://example.com/tallyboard/releases/2.8.1
- source_type: product-inspection
- publisher: Tallyboard
- published: 2026-02-18
- retrieved: 2026-03-11
- evidence_class: research-observation
- origin_key: https://example.com/tallyboard/releases/2.8.1
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Airplane mode on, open board 'Site jobs' viewed 5 minutes earlier: screen 'Couldn't load board. Check your connection.', no cards shown; reproduced 3 times on 2026-03-11."
- interpretation: The released app throws the cached data away from the user's point of view; offline users see nothing.
- limitations: Own inspection of version 2.8.1 on 2026-03-11, one Android device; iOS not inspected.

## Assumptions spotted

- [hypothesis] new: Field-service users find their next cards on a read-only offline board without help - kind: usability - importance: high - evidence: none

## Open questions

- Q-ux-03: Does the iOS app behave the same offline? - would be answered by: inspection on an iOS device

## Sources unavailable

- iOS test device: not available in this run
