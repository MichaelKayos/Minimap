---
id: tb-142-offline-mode-for-boards-tree
type: opportunity-tree
title: "Opportunity tree: Offline mode for boards"
status: current
iteration: ITER-02
outcome: People who work away from reliable connectivity keep track of their board work without paper copies or re-entered updates
tags:
  - fictional-example
---

# Opportunity tree: Offline mode for boards

## Outcome

People who work away from reliable connectivity keep track of their board work without paper copies or re-entered updates [hypothesis]. Observed as fewer support tickets about offline access and fewer reports of paper workarounds; no baseline exists yet [unknown].

## Tree

- O-01 I can't see my board when I have no signal [signal] (E-004, E-005, E-006, E-017) — frequency: recurring (4 independent origins in 3 of 6 channels searched; the eight session participants of EXP-01 are eight origins in one channel and not counted here)
  - Candidate: read-only offline boards on mobile, from the snapshot the app already keeps (E-001), with a last-update time (proposed by the item since its edit of 2026-04-14, phase 1) — prior art (E-009, E-019)
    - [EXP-01](experiments/EXP-01.md) interview (A-01) — concluded, supported (E-014)
    - [EXP-03](experiments/EXP-03.md) prototype-test (A-07) — concluded, supported (E-014)
    - [EXP-04](experiments/EXP-04.md) spike (A-04) — proposed
  - Candidate: full offline mode, view and edit on web, desktop and mobile (proposed by the item until 2026-04-14) — prior art: claimed by one alternative (E-010), with reported lost edits (E-011)
  - Baseline (comparator): copy the day's cards onto paper in the morning and work from the copy — cost: a paper copy made every morning and progress typed back in at night [user-statement] (E-005, E-016)
- O-02 What I do offline has to be typed in again later [signal] (E-005, E-008, E-016) — frequency: recurring (3 independent origins in 3 of 6 channels searched)
  - Candidate: queue status changes only (mark done), on mobile (proposed by the item since its edit, phase 2)
    - [EXP-02](experiments/EXP-02.md) spike (A-03) — proposed
  - Candidate: full offline mode (proposed by the item until 2026-04-14)
  - Baseline (comparator): update the board later from paper or memory — cost: every change typed back in at night [user-statement] (E-005)

## Comparison

| Candidate | Opportunities served | Against the baseline | Riskiest assumption | Prior art | Effort (size, basis) |
|---|---|---|---|---|---|
| Read-only offline boards on mobile (item phase 1) | O-01 | removes the morning paper copy for users who only need to see the board (E-005, E-015); progress is still re-entered later | A-01: users need to see the board offline, supported, criterion met (EXP-01, E-014); A-07 supported (EXP-03) | read-only on mobile with last-update time (E-009, E-019) | unknown, basis missing: no mobile team estimate; no sync change (F-009) |
| Queue status changes only (item phase 2) | O-02 | removes re-entering status changes (E-016); not content changes | A-03: queued changes merge without loss; today none (E-002) | none found | unknown, basis: EXP-02 not run |
| Full offline mode (item until 2026-04-14) | O-01, O-02 | would remove both costs, but risks lost work that the baseline does not (E-011) | A-03 | claimed (E-010), lost edits reported (E-011) | unknown, basis missing: no comparable change; feasibility risk high (F-010) |

- Leading candidate: read-only offline boards on mobile, the item's phase 1. It beats the baseline on its cited cost for the most-evidenced opportunity (O-01), and its riskiest assumptions are supported: A-01 by the problem evidence and EXP-01, A-07 by EXP-03, whose result is capped at medium confidence (E-014). Full offline mode rests on A-03, which today's sync layer contradicts (E-002).

## Graph

```mermaid
graph TD
  OUT["Outcome: keep track of board work without connectivity"]
  OUT --> O01["O-01 can't see my board offline"]
  OUT --> O02["O-02 offline work typed in again"]
  O01 --> S01["full offline mode (item until 2026-04-14)"]
  O01 --> S02["read-only offline boards on mobile (item phase 1)"]
  O01 -.-> B01["baseline (comparator): paper copy"]
  O02 --> S04["full offline mode (item until 2026-04-14)"]
  O02 --> S05["queue status changes only (item phase 2)"]
  O02 -.-> B02["baseline (comparator): update later"]
  S02 --> X01["EXP-01 interview, supported"]
  S02 --> X03["EXP-03 prototype-test, supported"]
  S02 --> X04["EXP-04 spike, proposed"]
  S05 --> X02["EXP-02 spike, proposed"]
```
