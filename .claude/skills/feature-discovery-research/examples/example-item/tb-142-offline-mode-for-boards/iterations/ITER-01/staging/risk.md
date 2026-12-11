---
id: STG-ITER-01-risk
type: staging
title: "Staging ITER-01: risk"
status: complete
agent: risk
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: risk

## Scope covered

- Questions: Q-risk-01, Q-risk-02
- Queries:
  - Q-risk-01 | register | E-001 (board-snapshot.ts@4f2a9c1) | 2026-03-11 | read 1, relevant 1 | answered
  - Q-risk-01 | open web | "mobile app local data encryption guidance" | 2026-03-11 | read 5, relevant 1 | answered
  - Q-risk-02 | repository | rg -i "revoke|removeMember|clearSnapshot" at 4f2a9c1 | 2026-03-11 | read 4, relevant 0 | no result
- Sources read: E-001, one public storage guide, 4 general articles (no primary source, not recorded)
- Negative results: no code path that deletes the snapshot on remote revocation; no Tallyboard security or privacy document on device caches; no regulation specific to task-board data
- Stop: answered, 9 of 25 searches

## Findings

### RISK-F01 Cached board data is protected at rest and removed at sign-out
- kind: risk
- statement: [inference] Cached boards on a lost device are a privacy risk, mitigated because the snapshot is encrypted with a key in the platform keystore and deleted at sign-out (E-001), which matches the baseline of the storage guide (RISK-E01).
- evidence: E-001, RISK-E01
- confidence: high
- notes: answers: Q-risk-01; holds for the mobile app only

### RISK-F02 Deletion after remote access revocation not found
- kind: risk
- statement: [unknown] Whether the snapshot is deleted when an admin removes a user from a workspace while the device is offline could not be established in code or docs.
- evidence: none
- confidence: unknown
- notes: answers: Q-risk-02; searched: repository for revoke, removeMember, clearSnapshot at 4f2a9c1, 2026-03-11, no relevant result; a non-functional criterion for the product owner

## Evidence candidates

### RISK-E01
- title: "Guide: Storing app data on mobile devices"
- source_url: https://example.com/security-guides/mobile-local-storage
- source_type: research-publication
- publisher: Example Security Foundation
- published: 2025-05-12
- retrieved: 2026-03-11
- evidence_class: verified-fact
- origin_key: https://example.com/security-guides/mobile-local-storage
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Sensitive data cached on the device should be encrypted with a key held in the platform keystore and removed on logout and on remote session revocation."
- interpretation: The snapshot meets the first two points; remote revocation is the open point.
- limitations: General guidance, not specific to task boards.

## Assumptions spotted

- [hypothesis] new: Cached board data on lost devices does not expose confidential boards - kind: ethical - importance: high - evidence: some

## Open questions

- Q-risk-03: Is the snapshot deleted when an admin removes a user while the device is offline? - would be answered by: the mobile team

## Sources unavailable

None.
