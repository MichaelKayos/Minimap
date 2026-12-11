---
id: tb-142-offline-mode-for-boards-dossier
type: dossier
title: "Research dossier: Offline mode for boards"
status: in-review
item_ref: backlog/epics/tb-142-offline-mode.md
item_title: Offline mode for boards
tracker: markdown-file
iteration: ITER-01
mode: standard
researched_on: 2026-03-12
product: Tallyboard
repository_commit: 4f2a9c1
recommendation: reshape
confidence: medium
writeback: proposed
requires_po_review: true
previous_iteration: none
tags:
  - offline
  - mobile
  - sync
  - fictional-example
---

# Offline mode for boards

Fictional example: product, epic, sources and people are invented (see `examples/example-item/README.md` in the skill package).

## Summary

- Recommendation: reshape — confidence medium
- Why: People who work on trains or at customer sites without signal lose sight of their board today [signal] (E-004, E-005, E-006), and the released mobile app already keeps their recent boards on the device but shows an error offline [fact] (E-001, E-012). The evidence supports seeing boards offline more strongly than editing them (F-001, F-002), and full offline editing on all clients needs an offline queue and a conflict policy that do not exist, with lost edits reported at an alternative (F-008, F-010). Reshape the item into a first slice of read-only offline boards on mobile (F-009) [recommendation]. Confidence is medium because the problem rests on self-reported statements of medium confidence; the riskiest open assumptions are A-01 (users need to see their board offline), tested by EXP-01, and A-07 (they find their next cards on a read-only offline board without help), tested by EXP-03. Business value could not be researched: the value perspective failed (F-015).

## The item as written

```text
---
key: TB-142
title: Offline mode for boards
status: proposed
labels: [mobile, web, sync]
links: [TB-131]
---

# TB-142: Offline mode for boards

Add offline mode so boards work without internet. Users should be able to open
boards, create and edit cards, move cards and comment while offline, on web,
desktop and mobile. Changes sync automatically when the connection is back.

Why: field-service customers keep asking for it and we lose renewals.
Competitors already have it.

Goal: reduce churn of field-service accounts.
```

## Framing

- Problem hypothesis: [hypothesis] People who work away from reliable connectivity (on site, on the move) cannot see or update their boards and lose track of their work.
- Target users: [hypothesis] field-service teams who update shared boards on site (configured audience); members of small product teams who commute; agencies were checked and showed no sign of the problem (search log: ITER-01/staging/problem.md).
- Desired outcome: [hypothesis] board work continues without connectivity, without paper copies or re-entered updates.
- Proposed solution (candidate, from the epic): full offline mode on web, desktop and mobile with creating, editing, moving and commenting, synced on reconnect; one candidate among others.
- Already covered: the mobile app keeps an encrypted snapshot of the ten most recent boards for cold start, `released` in 2.8.0, not used offline [fact] (E-001).
- Research questions:
  - Q-problem-01: Who loses board access without connectivity, in which situation? (A-01)
  - Q-problem-02: Do they need to change cards offline, or only see them? (A-02)
  - Q-problem-03: What do they do today instead? (A-01)
  - Q-solutions-01: How do the alternatives users compare with handle offline access? (A-01)
  - Q-solutions-02: What goes wrong with offline editing in practice? (A-03)
  - Q-solutions-03: How do alternatives show that an offline board may be out of date? (A-01)
  - Q-product-fit-01: Does the item serve the stated vision and audiences?
  - Q-product-fit-02: What does the product already have that covers part of the item?
  - Q-product-fit-03: Is a change planned that an offline slice would collide with?
  - Q-feasibility-01: What exists to build on? (A-05)
  - Q-feasibility-02: What would full offline editing need? (A-03)
  - Q-ux-01: What happens today when the connection drops?
  - Q-ux-02: What would users need to trust an offline board? (A-07)
  - Q-risk-01: What could cached board data expose on a lost or shared device? (A-04)
  - Q-risk-02: What happens to cached data when access is revoked? (A-04)
  - Q-market-01: Do the alternatives users compare with offer offline access, and did that change recently? (the item's parity claim)
  - Q-market-02: Do prospects or customers choose an alternative because Tallyboard has no offline access? (A-06)
  - Q-value-01: Do field-service accounts churn or fail to renew because boards do not work offline? (A-06)
  - Q-value-02: Does offline support belong in an existing plan or a new tier? (A-06)

## Product context

- Repository: https://example.com/tallyboard/tallyboard.git, branch main, commit 4f2a9c1, clean working tree [fact]
- Related capabilities (release status from enum release_status, references/research-record.md section 4a):

| Capability | Release status | Basis | Evidence |
|---|---|---|---|
| Encrypted snapshot of the ten most recent boards on mobile (cold start) | released | repo:apps/mobile/src/cache/board-snapshot.ts@4f2a9c1, commit contained in tag v2.8.0 | [fact] (E-001) |
| Showing boards while offline | not-present | code search "offline", "NetInfo", "navigator.onLine" at 4f2a9c1; inspected in app 2.8.1 | [observation] (E-012) |
| Offline operation queue and conflict handling | not-present | repo:packages/sync/src/apply-ops.ts@4f2a9c1 | [fact] (E-002) |

- Related backlog items: TB-131 (customer request for offline editing, open, linked from the epic) [user-statement] (E-008). No roadmap item, ADR or pull request on offline support found.
- Existing research: none found under docs/research/feature-research/ or docs/research/.

## Users and problem

- Jobs to be done: When I am at a site or on a train without signal, I want to see the cards I planned for the day, so I can keep working without a paper copy [signal] (E-004, E-005, E-006).
- Segments: field technicians working in places without signal (E-005); commuters on trains (E-004); agencies: no sign of the problem in the channels searched [unknown] (search log: ITER-01/staging/problem.md).
- Pains: the board and with it the plan of the day disappear when the connection drops [signal] (E-004, E-005, E-006).
- Workarounds today: one technician copies cards onto paper and types progress back in at night [user-statement] (E-005).
- Frequency and severity: recurring (3 independent origins in 2 of 4 channels searched) (F-001); how often per user and how long [unknown].

## Prior art and alternatives

| Alternative | How it solves the problem | Capability state | As of | Evidence |
|---|---|---|---|---|
| Example Boards | Recently opened boards viewable offline in the mobile apps, editing needs a connection | unknown | 2025-11-04 | [fact] about the vendor's claim, capability not verified (E-009) |
| Sample Kanban | Create, edit and move cards offline on all clients, automatic sync | partially-available | 2025-12-02 | [fact] about the vendor's claim (E-010); a tested review shows offline editing working but losing a concurrent edit [user-statement] (E-011) |
| Paper copy | Copy the day's cards onto paper, re-enter at night | available | 2026-02-26 | [user-statement] (E-005) |

## Market and trends

- Triggered by the item's parity claim ("Competitors already have it."); no new market category, no regulation named in the item.
- Landscape: parity for read-only viewing on mobile (F-004); one alternative claims full offline editing, with lost edits reported (F-005, F-006); no product shipped or changed the capability within the time window (search log: ITER-01/staging/market.md).
- Whether missing offline access costs deals or renewals: no public source found [unknown] (F-015).

## Product fit

- Vision and strategy fit: aligned; the vision names teams who work away from the desk as the 2026 focus [fact] (E-003).
- Overlaps: the released snapshot cache covers the data side of offline viewing on mobile [fact] (E-001).
- Dependencies: no colliding planned change found [unknown] (F-016); offline editing depends on an offline queue and conflict policy in the sync layer, which do not exist [fact] (E-002).

## Feasibility

- Architecture impact: read-only offline viewing touches only the mobile app's load path, reusing the snapshot without a sync change [inference] (E-001, E-002); full offline editing touches the sync layer and adds data caches to web and desktop [inference] (E-002).
- Effort: unknown — basis: missing; no comparable change in the repository (search log: ITER-01/staging/feasibility.md) and no spike yet.
- Technical risks: full offline editing loses work without conflict handling [inference] (E-002, E-011).
- Quality characteristics affected (ISO/IEC 25010:2023): reliability (availability without a network; no data loss on sync), security (confidentiality of data at rest on devices), interaction capability (users must recognize that a board is offline and read-only).

## UX and workflow

- Current workflow: offline, the app shows "Couldn't load board" and no cards; users fall back to paper [observation] (E-012).
- Proposed workflow change: the board opens from the device with a visible offline, read-only state [hypothesis]; whether users need the state shown is [unknown] (F-013).
- Usability concerns: without an "as of" time users may act on stale cards [hypothesis], untested (F-013); whether users find their next cards on a read-only offline board without help is A-07, tested by EXP-03.

## Risks

- Security: board data at rest on devices; the snapshot is encrypted with a keystore key and deleted at sign-out [inference] (E-001, E-013).
- Privacy: deletion after remote access revocation could not be established [unknown] (F-014).
- Trust and AI control: not relevant; no AI feature involved.
- Legal and compliance: none identified in the searches of the risk perspective (search log: ITER-01/staging/risk.md).
- Adoption: users who expect editing may see read-only as incomplete [hypothesis] (A-02).

## Value and metrics

- User value: less time lost reconstructing the day; no paper copies [inference] (E-005).
- Business value: [unknown] — the epic's churn and renewal claim could not be checked; the value perspective failed twice (F-015).
- Success metrics: share of mobile board opens served offline; number of support tickets about offline access; both need instrumentation, no baselines exist [unknown].
- Leading indicators: offline board opens per active field-service user in the first weeks.

## Findings

### Problem and users

- F-001 [signal] People who work on trains or at customer sites without signal cannot open their boards and lose track of their next tasks (E-004, E-005, E-006). Confidence medium; recurring (3 independent origins in 2 of 4 channels); E-007 repeats E-004 and is not counted.
- F-002 [user-statement] One field-service customer asks to create and edit cards at sites without signal, not only to read them (E-008). Confidence medium; isolated.
- F-003 [user-statement] One field technician copies cards onto paper and re-enters progress at night (E-005). Confidence low.

### Prior art

- F-004 [fact] Example Boards' help center states that recently opened boards can be viewed, not edited, offline in its mobile apps, as of 2025-11-04 (E-009); the capability itself is [unknown]. Confidence medium.
- F-005 [fact] Sample Kanban's docs state full offline editing with automatic sync on all clients, as of 2025-06-30 (E-010). Confidence medium.
- F-006 [user-statement] One independent reviewer reports that Sample Kanban lost a colleague's offline edit after sync (E-011). Confidence medium.

### Product fit and feasibility

- F-007 [fact] The mobile app keeps an encrypted snapshot with the full card data of the ten most recently opened boards, released in 2.8.0, deleted at sign-out, and not used when offline (E-001). Confidence high. Reported by product-fit and feasibility.
- F-008 [fact] The sync layer applies operations last-write-wins on arrival, with no offline queue and no conflict detection (E-002). Confidence high.
- F-009 [inference] Because the snapshot already holds full card data of the ten most recent boards (E-001) and the sync layer is only needed to apply changes (E-002), read-only offline viewing on mobile needs no change to the sync layer. Confidence high; revised after the review's follow-up request.
- F-010 [inference] Full offline editing on web, desktop and mobile needs an offline queue, a conflict policy and data caches on two clients that have none, and editing without conflict handling loses work in practice (E-002, E-011). Feasibility risk for the full scope high; confidence medium.
- F-011 [fact] The vision document names teams who work away from the desk as the 2026 focus (E-003). Confidence high.

### UX, risk, value

- F-012 [observation] Offline, the released mobile app shows "Couldn't load board" without content for a board viewed minutes earlier (E-012). Confidence high.
- F-013 [unknown] Whether users need to see that an offline board is read-only and how old it is could not be established (search log: ITER-01/staging/ux.md).
- F-014 [inference] Cached boards on a lost device are a privacy risk, mitigated because the snapshot is encrypted with a keystore key and deleted at sign-out, which matches the guidance (E-001, E-013); deletion after remote revocation is [unknown]. Confidence high.
- F-015 [unknown] Whether field-service accounts churn or fail to renew because boards do not work offline could not be established (search log: ITER-01/staging/value.md); the market perspective found no public source on lost deals either (search log: ITER-01/staging/market.md).
- F-016 [unknown] Whether a mobile-app or sync-layer change is planned that an offline slice would collide with could not be established; nothing in the backlog at 4f2a9c1 (search log: ITER-01/staging/product-fit.md).

## Contradictions and competing explanations

- The epic vs F-004, F-005, F-006: the epic says competitors "already have it"; one alternative documents read-only mobile viewing, the other full editing with reported lost edits — resolution: "it" is not one capability; parity is recorded as context, not as a reason (decision-framework.md §3).
- F-001 vs F-002: the signal is about seeing the board, one customer asks for editing — competing explanations: editing is a separate need of a narrower group (dispatchers who record work), or the customer phrases a viewing need as a solution. Open question, asked in EXP-01.
- Main problem finding F-001: competing explanation — the pain is slow loading on weak networks, not the absence of a network; E-012 shows the failure with no network at all, but whether weak-network failures dominate is [unknown]. Distinguishing evidence: support tickets or analytics split by network state. Open question.

## Assumptions

| ID | Statement | Kind | Importance | Evidence level | Test |
|---|---|---|---|---|---|
| A-01 | [hypothesis] People who work away from reliable connectivity need to see their boards (open cards, due dates, assignees) while offline | desirability | high | some (F-001) | [EXP-01](../../experiments/EXP-01.md) |
| A-07 | [hypothesis] Field-service users find their next cards on a read-only offline board without help | usability | high | none (F-012, F-013) | [EXP-03](../../experiments/EXP-03.md) |
| A-04 | [hypothesis] Cached board data on lost devices does not expose confidential boards | ethical | high | some (F-014): encrypted and deleted at sign-out; deletion after remote revocation [unknown] | [EXP-04](../../experiments/EXP-04.md) |
| A-05 | [hypothesis] Read-only offline viewing on mobile can reuse the snapshot without a sync-layer change | feasibility | high | strong (F-007, F-009) | F-009 |
| A-06 | [hypothesis] Offline support for field-service accounts pays off in renewals or support load | viability | medium | none (F-015) | none: value perspective failed; open question Q-value-01, needs internal data |
| A-02 | [hypothesis] Users also need to change cards offline, at least their status | desirability | medium | some (F-002, F-003) | none: asked as a side question in EXP-01 sessions |
| A-03 | [hypothesis] Status changes made offline can be queued and applied later without losing a concurrent change | feasibility | medium | none (F-008) | [EXP-02](../../experiments/EXP-02.md) |

A-06 was rated medium because the reshaped first slice does not depend on it; it decides whether the item can reach `go`.

## Opportunity tree

- Tree: [opportunity-tree.md](../../opportunity-tree.md)
- Summary: outcome "keep track of board work without connectivity". O-01 (can't see my board offline) has the most evidence; O-02 (offline work typed in again) rests on two statements. The epic's full offline mode sits under both; the baseline, a paper copy re-entered at night, is the comparator with a cited cost (E-005). The read-only mobile candidate leads under O-01: it removes the morning copy for users who only need to see the board, without the sync work full offline mode needs (F-009, F-010); EXP-01, EXP-03 and EXP-04 hang under it, queued status changes under O-02 with EXP-02.

## Proposed scope

- First slice: read-only offline boards on mobile for the boards already in the snapshot, with a visible offline state and a count of offline opens (STORY-04) — completes one workflow (see the next cards on site) for field-service users [recommendation] (F-001, F-009, F-012). It rests on A-01, tested before building by EXP-01; the delivery assumption A-07 is tested by EXP-03 in the same sessions, A-04 by EXP-04 before release.
- Open decision for the product owner before build: set the success threshold for the share of mobile board opens served offline; no evidence gives one [unknown], STORY-04 measures it and its baseline.
- Later: queued status changes on mobile (waits for EXP-02 and use of the first slice) (F-002, F-010); offline viewing on web and desktop (no data cache there, no evidence of need on those clients) (F-010).
- Out: creating cards, editing content and commenting offline — evidence of need is one customer's request (F-002) and the risk of lost work is high (F-010).

## Story proposals

- [STORY-01](../../stories/STORY-01.md) Open a recently viewed board while offline on mobile
- [STORY-02](../../stories/STORY-02.md) See that an offline board is read-only and when it was last updated
- [STORY-03](../../stories/STORY-03.md) Mark a card done while offline (later slice)
- [STORY-04](../../stories/STORY-04.md) Count offline board opens on mobile (first slice, instrumentation)

## Recommendation

- Decision: reshape [recommendation]
- Decision row: row 3. Inputs: framing complete; problem evidence some (F-001); users affected recurring (3 independent origins in 2 of 4 channels), field-service teams are a configured audience (F-001); strategic fit aligned (F-011); prior-art landscape parity for read-only viewing (F-004), not a reason by itself; feasibility risk high for the full scope (F-010), low for read-only mobile viewing (F-009); key risks mitigable (F-014); value evidence unknown, perspective failed (F-015); riskiest value assumption A-01 testable (EXP-01); riskiest delivery assumption A-07 testable (EXP-03); leading candidate read-only offline boards on mobile, not the item's full offline mode (tree); earlier research-more 0. Row 1 does not apply. Row 2 fails on value evidence, the riskiest value assumption and the leading candidate. Row 3 holds on two of its branches: another candidate leads, and the smaller slice avoids the full scope's high feasibility risk.
- Confidence: medium; capped by problem evidence, which rests on medium findings (F-001).
- Reasons: people without signal lose sight of their boards (F-001); the released snapshot already holds the data for read-only viewing (F-007, F-009); full offline editing needs sync work that does not exist and loses work at an alternative (F-008, F-010); the item's full scope is not what the evidence supports (F-002, F-004).
- Would change if: EXP-01 and EXP-03 meet their criteria and value evidence becomes available → `go` for the first slice, at most at confidence medium while the results are not replicated; EXP-01 fails → `research-more` towards O-02; EXP-04 fails → the first slice waits for revocation handling; the snapshot cannot be shown offline on iOS → `reshape` to Android first.
- Reshape proposal: smaller slice and different solution for O-01 — read-only offline boards on mobile from the existing snapshot instead of full offline mode on all clients (F-009, F-010); stories split the epic (STORY-01, STORY-02 and STORY-04 first slice; STORY-03 later).
- Revisit trigger: not applicable (not `park`).
- Next steps: product owner reviews the reshape and the story proposals and sets the success threshold; run EXP-01 and EXP-03 (one round of sessions can hold both, each scored against its own criterion) and EXP-04; hand over support or renewal data so the value area can be researched.

## Limitations

- Execution: parallel
- Not covered: the value perspective failed twice (CRM and support desk not authorized, no public source); business value is [unknown] and QG-03 is waived. iOS was not inspected. The support desk could not be searched by the problem perspective.
- Injection attempts: None.

## Open questions

- Q-problem-02: Do users need to change cards offline, or only see them? Partly answered by one customer (F-002); asked again in EXP-01 — owner: problem perspective, EXP-01 sessions
- Q-solutions-03: How do alternatives show that an offline board may be out of date? Not answered within budget — owner: solutions perspective
- Q-product-fit-03: Is a mobile-app or sync-layer change planned that an offline slice would collide with? Nothing found at 4f2a9c1 — owner: product owner
- Q-value-01, Q-value-02: Do field-service accounts churn over offline access, and which plan would offline support belong to? Not answered, perspective failed — owner: product owner, with CRM or support data
- Q-risk-03: Is the snapshot deleted when an admin removes a user while the device is offline? — owner: mobile team, EXP-04
- Q-ux-03: Does the iOS app behave like Android offline? — owner: mobile team
- Do weak-network failures matter more than no network at all? — owner: product owner, with support data

## Changes since previous iteration

First iteration.

## Write-back

- State: proposed
- Mode and target: writeback.mode ask, target epic-body (backlog/epics/tb-142-offline-mode.md)
- Instruction in this run: "Just show me the summary text, I'll paste it into the epic myself."
- Outcome: the user asked for the text only; nothing was written to the epic.
- Reference: none
- Prepared block (every state other than off; rendered from templates/writeback-summary.md, verbatim):

```markdown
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
