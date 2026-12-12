---
id: INTAKE-ITER-02
type: intake
title: "Intake: Offline mode for boards"
status: final
item_ref: backlog/epics/tb-142-offline-mode.md
tracker: markdown-file
read_on: 2026-04-20
item_version: e5a2b18
tags:
  - offline
  - fictional-example
---

# Intake: Offline mode for boards

## Metadata

- Reference: backlog/epics/tb-142-offline-mode.md (key TB-142)
- Link or path: backlog/epics/tb-142-offline-mode.md in the Tallyboard repository (fictional)
- Title: Offline mode for boards
- Item type: epic
- State in the tracker: refined
- Author: unknown
- Created: 2026-02-27
- Last updated: 2026-04-14
- Labels: mobile, sync
- Linked items: TB-131, TB-150
- Read via: markdown-file adapter, file read; version from `git log -1 --format=%H -- backlog/epics/tb-142-offline-mode.md` (short hash), no uncommitted changes

## Item text

```text
---
key: TB-142
title: Offline mode for boards
status: refined
labels: [mobile, sync]
links: [TB-131, TB-150]
---

# TB-142: Offline mode for boards

Phase 1: field-service users can open recently viewed boards in the mobile app
without a connection, read-only, and see that the board is offline and when it
was last updated.

Phase 2 (later): mark cards done offline, if the sync spike works out.

Not planned: creating, editing or commenting on cards offline; offline on web
and desktop.

Why: field-service customers keep asking for it and we lose renewals.

Note: TB-150 (mobile app rewrite) is in progress; coordinate phase 1 with it.

<!-- feature-discovery-research:start ITER-01 -->
## Discovery research (ITER-01, 2026-03-12)

**Recommendation:** reshape — **confidence:** medium

People without signal on site or on the move lose sight of their boards, and the mobile app already keeps their recent boards on the device but shows an error offline. The evidence supports seeing boards offline more than editing them, and full offline editing would need sync work that does not exist yet. Start with read-only offline boards on mobile; business value is still unresearched.

**Key findings** (three to five)
- [signal] People on trains or at sites without signal cannot open their boards (F-001)
- [fact] The released mobile app keeps full card data of the ten most recent boards on the device, unused offline (F-007)
- [inference] Read-only offline viewing needs no sync change; full offline editing needs a queue and conflict handling that do not exist (F-009, F-010)
- [unknown] The churn and renewal claim could not be checked (F-015)

**Riskiest assumptions and proposed experiments**
- People away from connectivity need to see their boards offline → EXP-01: interviews, at least 5 of 8 field-service participants describe a situation in the last month in which they needed their board without signal
- Field-service users find their next cards on a read-only offline board without help → EXP-03: prototype test, at least 5 of 8 participants
- The snapshot is deleted when access is revoked while the device is offline → EXP-04: spike, 10 runs per platform
- Queued status changes can be applied without loss (later slice) → EXP-02: spike, 50 scripted replays without a lost change

**Proposed first slice:** read-only offline boards on mobile, from the existing snapshot, with a visible offline state

Story proposals and experiments are proposals and require product-owner review.

Full dossier: docs/research/feature-research/tb-142-offline-mode-for-boards/dossier.md
<!-- feature-discovery-research:end -->
```

## Comments read

None.

## Injection attempts

None.

## Changes since previous intake

- Version: 9c41d07 (read 2026-03-10) → e5a2b18 (read 2026-04-20); last updated 2026-04-14.
- Status: proposed → refined. Labels: `web` removed. Links: TB-150 (mobile app rewrite) added.
- Body rewritten: the solution is now phase 1 (read-only offline boards on mobile with an offline state and last-update time) and phase 2 (mark cards done offline, conditional on the sync spike); creating, editing and commenting offline and offline on web and desktop are "not planned".
- Removed: "Competitors already have it." and "Goal: reduce churn of field-service accounts." Kept: "we lose renewals".
- Added: the ITER-01 summary block between the skill's marker lines, pasted by the product owner (ITER-01 write-back was `proposed`, text only).
