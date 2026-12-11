---
id: tb-142-offline-mode-for-boards-dossier
type: dossier
title: "Research dossier: Offline mode for boards"
status: in-review
item_ref: backlog/epics/tb-142-offline-mode.md
item_title: Offline mode for boards
tracker: markdown-file
iteration: ITER-02
mode: follow-up
researched_on: 2026-04-21
product: Tallyboard
repository_commit: 7b3e0d5
recommendation: go
confidence: medium
writeback: done
requires_po_review: true
writeback_ref: "backlog/epics/tb-142-offline-mode.md#ITER-02"
previous_iteration: ITER-01
tags:
  - offline
  - mobile
  - sync
  - fictional-example
---

# Offline mode for boards

Fictional example: product, epic, sources and people are invented (see `examples/example-item/README.md` in the skill package).

## Summary

- Recommendation: go — confidence medium
- Why: Field-service users and commuters lose sight of their boards without signal [signal] (E-004, E-005, E-006, E-017). In sessions with 8 field-service participants, 7 described a recent situation in which they needed their board without signal (F-017) and 7 found their next cards on a read-only offline board prototype without help (F-025), each meeting the criterion set in advance. The released mobile app already keeps the full card data of the ten most recent boards on the device (F-007), so the first slice needs no sync change (F-009); the mobile rewrite TB-150 keeps that cache (F-022). Offline access is a recurring support topic for field-service accounts (F-024). Build the item's phase 1, read-only offline boards on mobile with an offline state, last-update time and a count of offline opens [recommendation]. Confidence is medium, not high: the usability result comes from a prototype with participants recruited by the product owner, so it is capped until replicated in real use. The churn claim stays unchecked (F-015); revocation is tested by EXP-04 before release, and the riskiest open assumption for the later slice is A-03, tested by EXP-02.

## The item as written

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

## Framing

- Problem hypothesis: [hypothesis] People who work away from reliable connectivity (on site, on the move) cannot see or update their boards and lose track of their work.
- Target users: [hypothesis] field-service teams who update shared boards on site (configured audience); members of small product teams who commute; agencies showed no sign of the problem (search log: ITER-01/staging/problem.md).
- Desired outcome: [hypothesis] board work continues without connectivity, without paper copies or re-entered updates.
- Proposed solution (candidate, from the epic): since the edit of 2026-04-14, phase 1 read-only offline boards on mobile with an offline state and last-update time, phase 2 marking cards done offline; one candidate among others.
- Already covered: the mobile app keeps an encrypted snapshot of the ten most recent boards for cold start, `released` in 2.8.0, not used offline [fact] (E-001); unchanged at 7b3e0d5 (F-023).
- Research questions (follow-up; each selected by an open assumption or question of ITER-01 or by the intake diff):
  - Q-problem-02: Do users need to change cards offline, or only see them? (A-02)
  - Q-problem-04: What do participants look for on an offline board? (A-01)
  - Q-solutions-03: How do alternatives show that an offline board may be out of date?
  - Q-product-fit-03: Is a change planned that an offline slice would collide with? (intake diff: TB-150 linked)
  - Q-product-fit-04: Did the snapshot cache or the sync layer change since 4f2a9c1? (A-05)
  - Q-value-01: Do field-service accounts churn or fail to renew because boards do not work offline? (A-06)
  - Q-value-03: How much support load does missing offline access cause, and for whom? (A-06)
  - Q-review-01 to Q-review-03: over-claims, the EXP-01 and EXP-03 criteria as written, the decision inputs

## Product context

- Repository: https://example.com/tallyboard/tallyboard.git, branch main, commit 7b3e0d5, clean working tree [fact]
- Related capabilities (release status from enum release_status, references/research-record.md section 4a):

| Capability | Release status | Basis | Evidence |
|---|---|---|---|
| Encrypted snapshot of the ten most recent boards on mobile (cold start) | released | repo:apps/mobile/src/cache/board-snapshot.ts@4f2a9c1, commit contained in tag v2.8.0; unchanged up to 7b3e0d5 | [fact] (E-001) |
| Showing boards while offline | not-present | code search "offline", "NetInfo", "navigator.onLine" at 4f2a9c1, no change up to 7b3e0d5; inspected in app 2.8.1 | [observation] (E-012) |
| Offline operation queue and conflict handling | not-present | repo:packages/sync/src/apply-ops.ts@4f2a9c1, unchanged up to 7b3e0d5 | [fact] (E-002) |
| Mobile app rewrite (TB-150), keeps the snapshot API | in-development | ticket in progress, target Q3 2026 | [fact] (E-018) |

- Related backlog items: TB-131 (customer request for offline editing, open) [user-statement] (E-008); TB-150 (mobile app rewrite, in progress) [fact] (E-018).
- Existing research: the [ITER-01 dossier](../../iterations/ITER-01/dossier-ITER-01.md) of this item; none elsewhere.

## Users and problem

- Jobs to be done: When I am at a site or on a train without signal, I want to see the cards I planned for the day, so I can keep working without a paper copy [signal] (E-004, E-005, E-006, E-017).
- Segments: field technicians working in places without signal (E-005, E-014); commuters on trains (E-004); agencies: no sign of the problem [unknown] (search log: ITER-01/staging/problem.md).
- Pains: the board and with it the plan of the day disappear when the connection drops [signal] (E-004, E-005, E-006).
- Workarounds today: paper copies, re-entered at night [user-statement] (E-005, E-016).
- Frequency and severity: recurring (4 independent origins in 3 of 6 channels searched) (F-001); the eight session participants are eight origins but one channel and are not counted in it (E-014); in Q1 2026, 41 support tickets were tagged "offline", 29 from field-service accounts [signal] (E-017); time lost per user [unknown].

## Prior art and alternatives

| Alternative | How it solves the problem | Capability state | As of | Evidence |
|---|---|---|---|---|
| Example Boards | Recently opened boards viewable offline in the mobile apps with a "Last synced" time; editing needs a connection | unknown | 2025-11-04 | [fact] about the vendor's claim, capability not verified (E-009, E-019) |
| Sample Kanban | Create, edit and move cards offline on all clients, automatic sync | partially-available | 2025-12-02 | [fact] about the vendor's claim (E-010); a tested review shows offline editing working but losing a concurrent edit [user-statement] (E-011) |
| Paper copy | Copy the day's cards onto paper, re-enter at night | available | 2026-04-16 | [user-statement] (E-005, E-016) |

## Market and trends

- Not run in ITER-02: no open assumption or question of ITER-01 concerns market size or competition.
- From ITER-01 (triggered by the item's parity claim, since removed): parity for read-only viewing on mobile (F-004); one alternative claims full offline editing, with lost edits reported (F-005, F-006); no rapid change within the time window (search log: ITER-01/staging/market.md); no public source ties missing offline access to lost deals or renewals [unknown] (F-015).

## Product fit

- Vision and strategy fit: aligned; the vision names teams who work away from the desk as the 2026 focus [fact] (E-003).
- Overlaps: the released snapshot cache covers the data side of offline viewing on mobile [fact] (E-001).
- Dependencies: TB-150 rewrites the mobile app's data layer and keeps the snapshot API; phase 1 has to be built on or carried into it [fact] (E-018). Phase 2 depends on an offline queue and conflict policy in the sync layer, which do not exist [fact] (E-002).

## Feasibility

- Architecture impact: phase 1 touches only the mobile app's load path, reusing the snapshot without a sync change [inference] (E-001, E-002); unchanged at 7b3e0d5 (F-023).
- Effort: unknown — basis: missing; no comparable change in the repository (search log: ITER-01/staging/feasibility.md); the mobile team's estimate for the load path is the missing information.
- Technical risks: work done on the current app has to be carried into the TB-150 rewrite [inference] (E-018); phase 2 loses work without conflict handling [inference] (E-002, E-011).
- Quality characteristics affected (ISO/IEC 25010:2023): reliability (availability without a network), security (confidentiality of data at rest on devices), interaction capability (users must recognize that a board is offline, read-only and how old it is).

## UX and workflow

- Current workflow: offline, the app shows "Couldn't load board" and no cards; users fall back to paper [observation] (E-012).
- Proposed workflow change: the board opens from the device with a visible offline, read-only state and its last-update time [hypothesis]; in the prototype with this state, 7 of 8 participants found their next cards without help [observation] (E-014, F-025).
- Usability concerns: 4 of 8 participants looked for the last update time before trusting the board [observation] (E-014); the alternative shows it too [fact] (E-019).

## Risks

- Security: board data at rest on devices; the snapshot is encrypted with a keystore key and deleted at sign-out [inference] (E-001, E-013).
- Privacy: deletion after remote access revocation could not be established [unknown] (F-014); a non-functional criterion of STORY-01 for the product owner.
- Trust and AI control: not relevant; no AI feature involved.
- Legal and compliance: none identified in the searches of the risk perspective (search log: ITER-01/staging/risk.md).
- Adoption: some users want to mark cards done offline and may keep the paper list until phase 2 [user-statement] (E-016).

## Value and metrics

- User value: the plan of the day stays visible without signal; the paper copy becomes unnecessary for those who only need to see the board [inference] (E-005, E-014, E-015).
- Business value: offline access is a recurring support topic for field-service accounts [signal] (E-017, E-006); whether it affects renewals is [unknown] (F-015).
- Success metrics: share of mobile board opens served offline; number of support tickets tagged "offline" per quarter, against the Q1 2026 count (E-017); targets are for the product owner to set.
- Leading indicators: offline board opens per active field-service user in the first weeks; share of offline views where users open the last-update time.

## Findings

### Problem and users

- F-001 [signal] People who work on trains or at customer sites without signal cannot open their boards and lose track of their next tasks (E-004, E-005, E-006, E-017). Confidence high since ITER-02 (was medium); recurring (4 independent origins in 3 of 6 channels); E-007 repeats E-004 and is not counted.
- F-002 [user-statement] One field-service customer asks to create and edit cards at sites without signal, not only to read them (E-008). Confidence medium; isolated.
- F-003 [user-statement] One field technician copies cards onto paper and re-enters progress at night (E-005). Confidence low.
- F-017 [observation] In the EXP-01 interviews, 7 of 8 field-service participants described a situation in the last month in which they needed to see their board without signal; the criterion (at least 5 of 8) is met (E-014). Confidence medium (capped: PO-recruited sample, not replicated).
- F-018 [user-statement] One participant needs to see what is next on site and would change cards later (E-015). Confidence medium.
- F-019 [user-statement] One participant wants to mark cards done on site, otherwise keeps the paper list; 3 of 8 participants said so, all in one channel (E-016, E-014). Confidence medium.
- F-020 [observation] 4 of 8 participants looked for the time the offline board was last updated before trusting it (E-014). Confidence medium (capped: PO-recruited sample, prototype).

### Prior art

- F-004 [fact] Example Boards' help center states that recently opened boards can be viewed, not edited, offline in its mobile apps, as of 2025-11-04 (E-009); the capability itself is [unknown]. Confidence medium.
- F-005 [fact] Sample Kanban's docs state full offline editing with automatic sync on all clients, as of 2025-06-30 (E-010). Confidence medium.
- F-006 [user-statement] One independent reviewer reports that Sample Kanban lost a colleague's offline edit after sync (E-011). Confidence medium.
- F-021 [fact] Example Boards' help center states that offline boards show a "Last synced" time (E-019, same origin as E-009). Confidence medium.

### Product fit and feasibility

- F-007 [fact] The mobile app keeps an encrypted snapshot with the full card data of the ten most recently opened boards, released in 2.8.0, deleted at sign-out, and not used when offline (E-001). Confidence high.
- F-008 [fact] The sync layer applies operations last-write-wins on arrival, with no offline queue and no conflict detection (E-002). Confidence high.
- F-009 [inference] Because the snapshot already holds full card data of the ten most recent boards (E-001) and the sync layer is only needed to apply changes (E-002), read-only offline viewing on mobile needs no change to the sync layer. Confidence high.
- F-010 [inference] Full offline editing on web, desktop and mobile needs an offline queue, a conflict policy and data caches on two clients that have none, and editing without conflict handling loses work in practice (E-002, E-011). Feasibility risk for the full scope high; confidence medium.
- F-011 [fact] The vision document names teams who work away from the desk as the 2026 focus (E-003). Confidence high.
- F-016 [unknown] Whether a change is planned that an offline slice would collide with could not be established in ITER-01 (search log: ITER-01/staging/product-fit.md). Superseded in ITER-02 by F-022.
- F-022 [fact] TB-150, a rewrite of the mobile app's navigation and data layer, is in progress with a Q3 2026 target and keeps the snapshot cache API (E-018). Confidence high.
- F-023 [fact] Neither the snapshot cache nor the sync layer changed on main between 4f2a9c1 and 7b3e0d5 (E-001, E-002). Confidence high.

### UX, risk, value

- F-012 [observation] Offline, the released mobile app shows "Couldn't load board" without content for a board viewed minutes earlier (E-012). Confidence high.
- F-013 [unknown] Whether users need to see that an offline board is read-only and how old it is could not be established in ITER-01 (search log: ITER-01/staging/ux.md). Superseded in ITER-02 by F-020.
- F-014 [inference] Cached boards on a lost device are a privacy risk, mitigated because the snapshot is encrypted with a keystore key and deleted at sign-out, which matches the guidance (E-001, E-013); deletion after remote revocation is [unknown]. Confidence high.
- F-015 [unknown] Whether field-service accounts churn or fail to renew because boards do not work offline could not be established; the CRM was not provided and the support export does not mention renewals (search log: ITER-02/staging/value.md).
- F-024 [signal] In Q1 2026, 41 support tickets were tagged "offline", 29 of them from field-service plan accounts, alongside 57 votes on the feedback idea for offline access (E-017, E-006). Confidence high.
- F-025 [observation] In the EXP-03 prototype test, 7 of 8 field-service participants found their next three cards on a read-only offline board without help; the criterion (at least 5 of 8) is met (E-014). Confidence medium (capped: PO-recruited sample, prototype, not replicated).

## Contradictions and competing explanations

- The epic (ITER-01 version) vs F-004, F-005, F-006: "competitors already have it" — resolution: "it" is not one capability; the sentence was removed in the edit of 2026-04-14; parity is no reason by itself.
- F-018 vs F-019 (and F-002): one participant needs only to see the board, another wants to mark cards done, one customer asks for editing — resolution by segment and job: viewing is the shared need (F-017), status changes a narrower one (3 of 8, E-014), content editing one customer; kept as phase 2 behind EXP-02, editing out of scope.
- Main problem finding F-001: competing explanation — the pain is slow loading on weak networks, not the absence of a network. The support export is tagged "offline" without network state (E-017), and the prototype sessions described places with no signal at all (E-014); weak-network failures stay an open question.

## Assumptions

| ID | Statement | Kind | Importance | Evidence level | Test |
|---|---|---|---|---|---|
| A-01 | [hypothesis] People who work away from reliable connectivity need to see their boards (open cards, due dates, assignees) while offline | desirability | high | strong (F-001); EXP-01 met its criterion (F-017, capped at medium) | [EXP-01](../../experiments/EXP-01.md), concluded, supported |
| A-07 | [hypothesis] Field-service users find their next cards on a read-only offline board without help | usability | high | some, criterion met (EXP-03) (F-025); capped, not strong | [EXP-03](../../experiments/EXP-03.md), concluded, supported |
| A-04 | [hypothesis] Cached board data on lost devices does not expose confidential boards | ethical | high | some (F-014): encrypted and deleted at sign-out; deletion after remote revocation [unknown] | [EXP-04](../../experiments/EXP-04.md), proposed, before release |
| A-05 | [hypothesis] Read-only offline viewing on mobile can reuse the snapshot without a sync-layer change | feasibility | high | strong (F-007, F-009, F-023) | F-009 |
| A-06 | [hypothesis] Offline support for field-service accounts pays off in renewals or support load | viability | medium | some (F-024) for support load; none for renewals (F-015) | none: Q-value-01 needs CRM data |
| A-02 | [hypothesis] Users also need to change cards offline, at least their status | desirability | medium | some (F-002, F-019; contradicted for one participant by F-018) | none: decided by use of the first slice |
| A-03 | [hypothesis] Status changes made offline can be queued and applied later without losing a concurrent change | feasibility | medium | none (F-008) | [EXP-02](../../experiments/EXP-02.md), proposed |

## Opportunity tree

- Tree: [opportunity-tree.md](../../opportunity-tree.md)
- Summary: outcome "keep track of board work without connectivity". O-01 (can't see my board offline) now rests on 4 origins, with EXP-01 and EXP-03 supported. The baseline is the comparator: a morning paper copy and progress re-entered at night (E-005, E-016). The leading candidate, read-only offline boards on mobile, removes the paper copy for users who only need to see the board and is the item's phase 1 since the edit. O-02 (offline work typed in again) leads to queued status changes, the item's phase 2, behind EXP-02. Full offline mode stays in the tree as the item's former solution.

## Proposed scope

- First slice: read-only offline boards on mobile for the boards in the snapshot, with an offline, read-only state, the last-update time and a count of offline opens (the item's phase 1) — completes one workflow (see the next cards on site) for field-service users; confirmed unchanged from ITER-01, with the last-update time now evidenced [recommendation] (F-017, F-025, F-009, F-020). It rests on A-01, supported before building (F-001, EXP-01); A-07 is supported (EXP-03) and STORY-02 and STORY-04 retire it in real use; A-04 is tested by EXP-04 before release.
- Open decision for the product owner before build: set the success threshold for the share of mobile board opens served offline and for support tickets tagged "offline" per quarter; the evidence gives a baseline for the tickets (E-017), not a target [unknown]. STORY-04 measures both.
- Later: queued status changes on mobile, the item's phase 2, after EXP-02 meets its criterion (F-019, F-010); offline viewing on web and desktop, no data cache there and no evidence of need on those clients (F-010).
- Out: creating cards, editing content and commenting offline — one customer's request (F-002) against a high risk of lost work (F-010); the item now lists them as "not planned".

## Story proposals

- [STORY-01](../../stories/STORY-01.md) Open a recently viewed board while offline on mobile (first slice, unchanged)
- [STORY-02](../../stories/STORY-02.md) See that an offline board is read-only and when it was last updated (first slice, evidence added in ITER-02)
- [STORY-03](../../stories/STORY-03.md) Mark a card done while offline (later slice, unchanged)
- [STORY-04](../../stories/STORY-04.md) Count offline board opens on mobile (first slice, instrumentation; baseline added in ITER-02)

## Recommendation

- Decision: go [recommendation]
- Decision row: row 2. Inputs: mode follow-up (not quick); framing complete; problem evidence strong (F-001, F-024); users affected recurring (4 independent origins in 3 of 6 channels, the session participants not counted as a channel), field-service teams are a configured audience (F-001); strategic fit aligned (F-011), with TB-150 as a dependency that keeps the snapshot API (F-022); prior-art landscape parity for read-only viewing (F-004, F-021), not a reason by itself; feasibility risk low for the first slice (F-009, F-023); key risks mitigable (F-014), remote revocation tested by EXP-04 before release; value evidence some (F-024); riskiest value assumption A-01 supported: evidence strong (F-001), and EXP-01 met its criterion (F-017); riskiest delivery assumption A-07 supported, criterion met (EXP-03, F-025); leading candidate read-only offline boards on mobile, the item's phase 1, which beats the baseline's cited cost (tree); earlier research-more 0. Row 1 does not apply.
- Confidence: medium; capped by the riskiest delivery assumption A-07, whose only finding rests on EXP-03: participants recruited by the product owner, a prototype, not replicated (F-025). Every other critical input rests on high-confidence findings (F-001, F-011, F-009, F-014, F-024); F-017 is capped the same way, but A-01 does not rest on it alone.
- Reasons: the problem is real and recurring for a configured audience (F-001, F-024); the participants needed and could use a read-only offline board (F-017, F-025); the released snapshot makes the first slice cheap and the mobile rewrite keeps it (F-009, F-022); the item adopted the reshaped first slice.
- Would change if: STORY-04's count of offline opens in the first weeks, or a second round of sessions with participants drawn by the research lead from the accounts behind the Q1 offline tickets (E-017), meets the EXP-03 criterion → confidence high (replication lifts the cap); the replication contradicts A-07 → redesign the offline state before release, `reshape` if it cannot be fixed in the first slice; TB-150 drops the snapshot API before phase 1 ships → `reshape` to build phase 1 inside the rewrite; EXP-04 fails → key risks become blocking for a user-visible cache, `reshape` until revocation is handled; EXP-02 fails → phase 2 leaves the scope.
- Reshape proposal: not applicable; the reshape of ITER-01 was adopted by the edit of the item.
- Revisit trigger: not applicable (not `park`).
- Next steps: product owner reviews STORY-01, STORY-02 and STORY-04 and plans them with the mobile team against TB-150; set the success thresholds and the non-functional thresholds of STORY-01; approve EXP-04 before release and decide on EXP-02 for phase 2; hand over CRM data if the renewal question (Q-value-01) should be answered.

## Limitations

- Execution: parallel
- Not covered: none in this iteration. Carried over: business value is evidenced by support load only, renewals stay [unknown] (F-015); iOS not inspected (from ITER-01). EXP-01 and EXP-03 ran with participants recruited by the product owner, EXP-03 on a prototype, not real use; not replicated, so the recommendation's confidence is capped at medium.
- Injection attempts: None.

## Open questions

- Q-value-01: Do field-service accounts churn over offline access? — owner: product owner, with CRM data
- Q-value-02: Which plan would offline support belong to? — owner: product owner
- Q-risk-03: Is the snapshot deleted when an admin removes a user while the device is offline? — owner: mobile team, EXP-04
- Q-ux-03: Does the iOS app behave like Android offline? — owner: mobile team
- Will phase 1 ship before or inside TB-150? — owner: product owner and mobile team
- Do weak-network failures matter more than no network at all? — owner: product owner, with support data split by network state

## Changes since previous iteration

- Item changed (9c41d07 → e5a2b18, edited 2026-04-14): status refined; the solution is now phase 1 read-only offline boards on mobile and phase 2 marking cards done offline; editing, commenting and web/desktop "not planned"; the parity sentence and the churn goal removed; TB-150 linked; the ITER-01 summary block pasted by the product owner.
- New evidence: E-014 to E-016 minted in step 3 from the session notes (the tally against the EXP-01 and EXP-03 criteria, two participant statements); E-017 to E-019 in step 8 (support export, TB-150, a second quote from the Example Boards page as duplicate of E-009). Repository 4f2a9c1 → 7b3e0d5, relevant code unchanged (F-023).
- Findings: F-017 to F-025 added (F-017 and F-025 minted by the lead from EXP-01 and EXP-03, capped at medium); F-001 raised from medium to high; F-013 superseded by F-020, F-016 by F-022; F-015 still unknown.
- Assumptions: A-01 some → strong (F-001 rose to high with the support export; EXP-01 met its criterion, its own finding capped); A-07 none → some, supported (EXP-03 met its criterion, capped); A-06 none → some (support load); A-02 stays some, now with evidence on both sides; A-04 stays some until EXP-04 runs.
- Experiments: EXP-01 and EXP-03 concluded, outcome supported; EXP-02 and EXP-04 still proposed, outcome not-run.
- Stories: unchanged cut; STORY-02 got evidence (E-014, E-019), its criteria unchanged; STORY-04 got the support baseline (E-017).
- Recommendation: reshape (medium) → go (medium), because the riskiest value and delivery assumptions are now supported, value evidence exists, the item adopted the reshaped first slice, and the dependency TB-150 keeps the snapshot API. Confidence stays medium: the usability result (EXP-03) is capped until replicated.
- Perspectives: ITER-01's failed value perspective ran and completed in this iteration.

## Write-back

- State: done
- Mode and target: writeback.mode ask, target epic-body (backlog/epics/tb-142-offline-mode.md)
- Instruction in this run: "Yes, put the summary into the epic." (after the prepared block and its target were shown)
- Outcome: attended run, user confirmed. The epic was re-read immediately before writing; its version was still e5a2b18. The marker lines of the ITER-01 block (pasted by the product owner) were found once each; everything from the start line through the end line was replaced by the block below. No byte outside the marker lines changed; not committed (the user commits). No story items created (allow_create_stories_in_tracker false).
- Reference: backlog/epics/tb-142-offline-mode.md#ITER-02
- Prepared block (every state other than off; rendered from templates/writeback-summary.md, verbatim; this is the block written):

```markdown
<!-- feature-discovery-research:start ITER-02 -->
## Discovery research (ITER-02, 2026-04-21)

**Recommendation:** go — **confidence:** medium

Field-service users lose sight of their boards without signal; in sessions with 8 field-service participants, 7 had needed their board without signal in the last month and 7 found their next cards on a read-only offline board prototype without help. The mobile app already keeps the boards' data on the device, the mobile rewrite keeps that cache, and offline access is a recurring support topic for field-service accounts. Build phase 1 as written, with a count of offline opens. Confidence is medium because the usability test used a prototype with participants recruited by the product owner; usage of phase 1 would confirm it. Whether offline access affects renewals is still unchecked.

**Key findings** (three to five)
- [signal] People on trains or at sites without signal cannot open their boards (F-001)
- [observation] EXP-01 and EXP-03 met their criteria: 7 of 8 participants each, capped at medium (F-017, F-025)
- [inference] Read-only offline viewing needs no sync change; the snapshot is unchanged and kept by the TB-150 rewrite (F-009, F-022)
- [signal] 41 support tickets tagged "offline" in Q1 2026, 29 from field-service accounts (F-024)

**Riskiest assumptions and proposed experiments**
- The snapshot is deleted when access is revoked while the device is offline → EXP-04: spike, 10 runs per platform, before release
- Queued status changes can be applied without loss (phase 2) → EXP-02: spike, in 50 scripted replays no change is lost and every conflict is recorded

**Proposed first slice:** phase 1 as written: read-only offline boards on mobile with an offline state, the last-update time and a count of offline opens (STORY-01, STORY-02, STORY-04)

Story proposals and experiments are proposals and require product-owner review.

Full dossier: docs/research/feature-research/tb-142-offline-mode-for-boards/dossier.md
<!-- feature-discovery-research:end -->
```
