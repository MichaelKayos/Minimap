# Example research run: RUN-20261001-01 step by step

This walkthrough narrates the second run on the example knowledge base (KB) [`example-knowledge-base/`](example-knowledge-base/README.md). Everything in it is fictional: Tallyboard, its competitors and every source, with all URLs on `example.com`. The run is an **incremental, light** run (the weekly slot), one month after the baseline [`RUN-20260901-01`](example-knowledge-base/runs/RUN-20260901-01/RUN-20260901-01.md). It ends `completed-with-limitations` because the mandatory `voc` perspective failed twice.

Step names and completion criteria come from [`../SKILL.md`](../SKILL.md#procedure). Their detail is in [`../references/research-sop.md`](../references/research-sop.md). The Tallyboard configuration uses the defaults of [`../config/product.config.example.yaml`](../config/product.config.example.yaml): freshness 90 days for competitor capabilities and 180 days for user signals, default prioritization weights, and `retry_failed_once: true`. Its look-back is `time_window_days: 30`.

## State before the run

From the baseline run, the KB holds:
- 2 competitors, 4 capabilities, 3 user problems, 2 feature requests and 2 segments
- 3 open gaps, 2 opportunities and 1 market signal
- 12 evidence notes
- 1 recommendation, 1 backlog candidate and 1 proposed decision

Snapshot: [`runs/RUN-20260901-01/SNAP-RUN-20260901-01.md`](example-knowledge-base/runs/RUN-20260901-01/SNAP-RUN-20260901-01.md).

Since then, three things happened outside the KB:
- Tallyboard released 2.4.0 with recurring cards on 2026-09-24.
- Tallyboard opened PR 212 for calendar sync on 2026-09-15; it is still open.
- Kanbanly released 7.0 with an offline mode for its mobile apps on 2026-09-18.

Meanwhile, the community forum is down and the issue tracker rate-limits the research agents.

## The 28 steps

**1. Load configuration.** The lead reads the configuration. It gives the KB path (`docs/research/product-intelligence/`), the freshness limits, `allow_waivers` and `retry_failed_once`. Files changed: none.

**2. Determine mode.** The request names no mode. The last completed run is 30 days old, under `deep_interval_days` (90), so the mode is `incremental`, at `light` depth (weekly slot). The lead creates the manifest [`runs/RUN-20261001-01/RUN-20261001-01.md`](example-knowledge-base/runs/RUN-20261001-01/RUN-20261001-01.md) with `status: in-progress` and `current_step: 2`. No `interrupted` run exists, so there is nothing to resume.

**3. Load previous state.** The lead loads:
- `previous_run: "[[RUN-20260901-01]]"` (status `completed`) and its snapshot.
- The open items: [GAP-0001](example-knowledge-base/gaps/GAP-0001.md), [GAP-0002](example-knowledge-base/gaps/GAP-0002.md), [GAP-0003](example-knowledge-base/gaps/GAP-0003.md), both opportunities and the three problems.

[DEC-0001](example-knowledge-base/decisions/DEC-0001.md) is still `proposed`. No human decision has been recorded since, so [REC-0001](example-knowledge-base/recommendations/REC-0001.md) and [BLC-0001](example-knowledge-base/backlog-candidates/BLC-0001.md) remain proposals.

**4. Establish the product baseline.** The lead inspects main at `f6e5d4c3b2a1`, release 2.4.0, and the open PRs. It writes [`baselines/PB-20261001-01.md`](example-knowledge-base/baselines/PB-20261001-01.md) with `previous_baseline: "[[PB-20260901-01]]"`, `release_basis: tagged-release` (Tallyboard tags its releases) and `#212 open` in `prs_considered`. The `## Capability status` table records:
- [CAP-0002](example-knowledge-base/capabilities/CAP-0002.md) as `released`, based on the release notes.
- [CAP-0003](example-knowledge-base/capabilities/CAP-0003.md) as `proposed-in-pr`, because the PR is open and not merged. The PR is not treated as released.

**5. Determine product changes.** The baseline lists two changes: CAP-0002 `missing → released` and CAP-0003 `missing → proposed-in-pr`. A release-status change fires the conditional `capability` perspective.

**6. Set objectives and questions.** The manifest gets numbered questions for `competitive`, `voc`, `market` (conditional), `capability` and `review`, with IDs from `Q-competitive-01` on. The staging search logs refer to these IDs. The `### Revalidation queue` is empty, because no evidence is due: [EV-0002](example-knowledge-base/evidence/EV-0002.md) and [EV-0004](example-knowledge-base/evidence/EV-0004.md) are 30 days old, under the 90-day limit. `competitive` rechecks them anyway, because it reads those pages while looking for releases.

**7. Define scope and time window.**
- The window runs from `window_start: 2026-09-01` (the previous run's `window_end`) to `window_end: 2026-10-01`.
- For incremental light, `competitive`, `voc` and `review` are mandatory. `market` and `capability` are planned as conditional, and `capability` has already fired.
- The manifest lists `agents_planned: [competitive, voc, market, capability, review]` and `agents_carried_forward: [strategy, ux, engineering, security, business, opportunity]`.

**8. Dispatch perspectives.** `competitive`, `voc` and `capability` start as parallel subagents. Each gets its brief, the run ID, its staging path, the questions, the window, the new baseline, and the IDs and titles of existing entries in its area. `market` waits for its trigger. `review` is queued until the others finish.

**9. Independent research.**
- `competitive` writes [`STG-RUN-20261001-01-competitive.md`](example-knowledge-base/runs/RUN-20261001-01/staging/STG-RUN-20261001-01-competitive.md) with `status: complete`. It finds Kanbanly 7.0 with offline mode for the mobile apps only, which it rates `partially-available`. StickyStack has no release, recorded as a negative result in the search log. Both rechecks found the pages unchanged.
- `competitive` reported a competitor-move inside the window, which is the light-run trigger for `market`. The lead dispatches `market`, which writes [`STG-RUN-20261001-01-market.md`](example-knowledge-base/runs/RUN-20261001-01/staging/STG-RUN-20261001-01-market.md) with `status: complete`. It records the competitor-move as a new market-signal finding. Its search for a second independent source for [MS-0001](example-knowledge-base/market-signals/MS-0001.md) found nothing, which is also a negative result.
- `capability` writes [`STG-RUN-20261001-01-capability.md`](example-knowledge-base/runs/RUN-20261001-01/staging/STG-RUN-20261001-01-capability.md) with `status: complete`. It finds the 2.4.0 release and the open PR 212.
- `voc` attempt 1 fails: the forum returns HTTP 503 and the issue tracker HTTP 429. Per `retry_failed_once`, the lead retries once with a narrower scope (the issue tracker only, issues updated since 2026-09-01). Attempt 2 fails with HTTP 429 again.
  - The staging file [`STG-RUN-20261001-01-voc.md`](example-knowledge-base/runs/RUN-20261001-01/staging/STG-RUN-20261001-01-voc.md) keeps `status: failed` and `attempt: 2`. Its first line under `## Scope covered` is `failure_reason: ...`. Both URLs are in `sources_unavailable`, and a search log with `blocked` rows.
  - The manifest gets `agents_failed: [voc]` and two `## Agent log` lines with the reasons. The research SOP reserves `agents_unavailable` for a perspective that cannot run at all; `voc` ran and failed.

**10. Normalize.** All 7 findings in the complete staging files have a kind, a statement tag, evidence references and a confidence. The negative result is tagged `[unknown]`.

**11. Deduplicate.** The lead mints three new evidence notes, starting at the next free number after EV-0012:
- [EV-0013](example-knowledge-base/evidence/EV-0013.md): 2.4.0 release notes.
- [EV-0014](example-knowledge-base/evidence/EV-0014.md): PR 212.
- [EV-0015](example-knowledge-base/evidence/EV-0015.md): Kanbanly 7.0 release notes.

Two candidates need no new note:
- `competitive` and `market` each found the Kanbanly 7.0 notes. Their candidates share one `origin_key`, so they become one note, EV-0015, and count as one origin.
- The two recheck candidates carry the `origin_key` of EV-0002 and EV-0004, so those existing notes are confirmed.

The `maps_to` values (CMP-0001, CMP-0002, CAP-0002, CAP-0003, MS-0001) are confirmed. Every finding and candidate gets one line in the manifest's `## Merge map`, for example `COMPETITIVE-E001, MARKET-E001 -> EV-0015 (new, one origin_key)`.

**12. Cross-reference.** The market finding becomes [MS-0002](example-knowledge-base/market-signals/MS-0002.md), linked to [CMP-0001](example-knowledge-base/competitors/CMP-0001.md), MS-0001 and GAP-0003. EV-0013 links to GAP-0001 and EV-0014 to GAP-0002.

**13. Investigate contradictions.** No new contradiction. The existing one on [UP-0003](example-knowledge-base/user-problems/UP-0003.md) stays an open question: interview [EV-0008](example-knowledge-base/evidence/EV-0008.md) against survey [EV-0009](example-knowledge-base/evidence/EV-0009.md). Kanbanly shipping offline mode says nothing about how many Tallyboard field users lack connectivity.

**14. Critical review.** `review` reads all staging files, including the failed one, plus the merged draft, and writes [`STG-RUN-20261001-01-review.md`](example-knowledge-base/runs/RUN-20261001-01/staging/STG-RUN-20261001-01-review.md). After the standard staging sections, it adds `## Verdicts`, `## Follow-up requests`, `## Contradictions`, a bias checklist covering C01 to C18, and `## Approval`, following [`../agents/critical-review.md`](../agents/critical-review.md). Its verdicts:
- GAP-0001: `approve`. The resolution rests on a release inside the window. [UP-0001](example-knowledge-base/user-problems/UP-0001.md) must still not be set to `addressed` without user evidence.
- GAP-0002: `needs-follow-up` (FU-01, fallback: keep `proposed-in-pr`). PR 212 is not a release, so the gap may be `in-progress` but not `resolved`.
- CAP-0004 and GAP-0003: `approve`. `partially-available` is the right state for a mobile-only release. A competitor having a capability scores competitive urgency at most 1 without user comparison evidence.
- MS-0002: `approve`, with the two candidates for the same release counted once.
- UP-0001..UP-0003, FR-0001, FR-0002: `revise`. Report them as "not reviewed", never as "unchanged".

Approval: `approved with conditions: report problems and requests as not reviewed`.

**15. Follow-up research.** Review's FU-01 asks whether PR 212 was merged by the end of the window. The capability agent checks: still open on 2026-10-01. The review file records the GAP-0002 verdict as `approve` (was needs-follow-up, FU-01 answered), and the answer goes into the step log.

**16. Update competitor and capability inventories.** Each note that gained a new independent origin is `strengthened`. This class outranks `changed` in the precedence of [`../references/research-delta-methodology.md`](../references/research-delta-methodology.md#2-precedence), so the state change is named in the History line as "also changed".

| Note | Change | Delta | Cause |
|---|---|---|---|
| CMP-0001 | `last_release_seen: 7.0`; EV-0015 added | strengthened | external |
| [CAP-0002](example-knowledge-base/capabilities/CAP-0002.md) | `product_state: available`, `product_release_status: released`; EV-0013 added | strengthened | internal |
| [CAP-0003](example-knowledge-base/capabilities/CAP-0003.md) | `under-development` / `proposed-in-pr`; EV-0014 added | strengthened | internal |
| [CAP-0004](example-knowledge-base/capabilities/CAP-0004.md) | `## Competitor states` row for CMP-0001: `planned → partially-available`, evidence EV-0015, as of 2026-10-01. The product column stays `not-available (missing)` | strengthened | external |
| CMP-0002 | rechecked, no content change | unchanged | – |
| [CAP-0001](example-knowledge-base/capabilities/CAP-0001.md) | rechecked, no content change | unchanged | – |

**17. Update problem and request inventories.** voc produced no finding, so there is nothing to merge. UP-0001..UP-0003 and FR-0001..FR-0002 keep `last_run: "[[RUN-20260901-01]]"`. The lead does not set UP-0001 to `addressed` on the strength of the release alone; that needs users confirming it, so it becomes a question for the next run.

**18. Reassess gaps.** The lead checks each open gap against PB-20261001-01:
- **GAP-0001 No recurring tasks → `resolved`** (internal: our own release). It gets `delta: resolved`, `resolved_by: 2.4.0 (PB-20261001-01)` and EV-0013. The release date, commit and URL go into the History line. The validator requires `resolved_by` on a resolved gap; the capability's release status is `released` in both the CAP note and the baseline.
- **GAP-0002 No calendar sync → `in-progress`** (internal). It gets `delta: changed`, EV-0014 and the current state "Proposed in open PR 212, not merged or released". It is not resolved, because an open PR is `proposed-in-pr`, not released. It is not `strengthened` either: EV-0014 documents a fix in progress, not more support for the gap.
- **GAP-0003 No offline access → still `open`** (external), with `delta: strengthened`. EV-0015 is a new independent origin for the market expectation behind the gap.

**19. Reassess opportunities.** The `opportunity` perspective does not run at light depth, so [OPP-0001](example-knowledge-base/opportunities/OPP-0001.md) and [OPP-0002](example-knowledge-base/opportunities/OPP-0002.md) are not touched. MS-0001 was reviewed by `market` and is `unchanged`. The delta report says OPP-0002 should be reassessed at the next standard run, because PR 212 may move it toward `in-delivery`.

**20. Prioritize.** The open gaps are rescored per [`../references/prioritization-framework.md`](../references/prioritization-framework.md), and no score changes:
- GAP-0003 keeps `score_competitive_urgency: 1`. A competitor shipping the capability does not count as user comparison evidence. The gap stays `needs-validation` (attractiveness medium, confidence low, one origin with a contradiction).
- GAP-0002 stays `monitor` (attractiveness medium): alignment 3 and severity high, but `score_recurrence` stays `unknown` because the user-signal sample was too small to count, and urgency 1 with differentiation 0 keeps the mean at 1.60. PR 212 changes delivery, not the score.
- The resolved GAP-0001 keeps the class it had when it closed (`monitor`). That class was right, because a table-stakes capability with no evidence that users compare on it is not a competitive necessity.

No priority class changes, and the delta report says why.

**21. Delta analysis.** The lead runs `python scripts/generate-delta.py diff <kb> --run RUN-20261001-01`. The mechanical draft lists 4 new, 2 status changes (GAP-0001, GAP-0002), 5 strengthened candidates, 5 unchanged and 22 not reviewed. Its "Declared vs mechanical" section is empty: the declared classes match the draft. Every class other than `unchanged` names its cause:

| Entity | Delta | Cause | Why |
|---|---|---|---|
| GAP-0001 | resolved | internal | Our release 2.4.0 shipped the capability |
| CAP-0002 | strengthened (also changed) | internal | Release notes; release status missing → released |
| CAP-0003 | strengthened (also changed) | internal | Our open PR 212 |
| GAP-0002 | changed | internal | Status open → in-progress because of PR 212 |
| CMP-0001, CAP-0004 | strengthened (also changed) | external | Kanbanly 7.0 release |
| GAP-0003 | strengthened | external | Competitor shipped the capability |
| MS-0002, EV-0015 | new | external | Competitor release |
| EV-0013, EV-0014 | new | internal | Own release and PR |

**22. Recommendations.** No new recommendation. REC-0001 (validate offline needs before scoping) still holds: the competitor move does not answer the open question. No backlog candidate is created or changed, so the incremental run needs no `backlog` report.

**23. Deliverables.** Incremental light requires three reports (registry `required_reports`), written to `runs/RUN-20261001-01/reports/`:
- [executive summary](example-knowledge-base/runs/RUN-20261001-01/reports/RUN-20261001-01-executive-summary.md), with DEC-0001 under "Decisions needed from the product owner"
- [delta report](example-knowledge-base/runs/RUN-20261001-01/reports/RUN-20261001-01-delta-report.md)
- [quality report](example-knowledge-base/runs/RUN-20261001-01/reports/RUN-20261001-01-quality-report.md), with the execution disclosure and the decisions awaiting the product owner

The lead also writes four optional reports, so the product owner sees the changed gaps and capabilities in context:
- [gap inventory](example-knowledge-base/runs/RUN-20261001-01/reports/RUN-20261001-01-gap-inventory.md)
- [needs inventory](example-knowledge-base/runs/RUN-20261001-01/reports/RUN-20261001-01-needs-inventory.md), with every row marked as carried forward
- [opportunity inventory](example-knowledge-base/runs/RUN-20261001-01/reports/RUN-20261001-01-opportunity-inventory.md)
- [capability matrix](example-knowledge-base/runs/RUN-20261001-01/reports/RUN-20261001-01-capability-matrix.md)

A light run has no research report and no scorecard. No backlog candidate changed, so no `backlog` report is due.

**24. Validate.** `python scripts/validate-research.py <kb> --run RUN-20261001-01` exits 0. All 19 gates pass. QG-02 ("Mandatory perspectives covered or marked unavailable") passes because voc is recorded in `agents_failed` with its reason. [`../references/quality-gates.md`](../references/quality-gates.md) neither needs nor allows a waiver for that gate.

**25. Update persistent state.** Steps 16 to 20 touched 12 existing notes:
- CMP-0001 and CMP-0002
- CAP-0001 to CAP-0004
- GAP-0001 to GAP-0003
- EV-0002, EV-0004 and MS-0001

Each gets `last_run: "[[RUN-20261001-01]]"`, its `delta`, `last_reviewed: 2026-10-01` and a new `## History` line on top. GAP-0001, for example:

```markdown
- 2026-10-01 [[RUN-20261001-01]] resolved (internal): recurring cards released in 2.4.0 on 2026-09-24, commit f6e5d4c3b2a1, https://example.com/tallyboard/releases/2.4.0 ([[EV-0013]]). [[UP-0001]] not yet re-checked with users (voc failed this run).
- 2026-09-02 [[RUN-20260901-01]] new (external): identified against [[PB-20260901-01]] ([[EV-0001]], [[EV-0005]]).
```

The 4 new notes (EV-0013 to EV-0015 and MS-0002) start their History. The 22 untouched notes keep `last_run: "[[RUN-20260901-01]]"`.

**26. Archive the run.** `python scripts/generate-delta.py snapshot <kb> --run RUN-20261001-01` writes [`SNAP-RUN-20261001-01.md`](example-knowledge-base/runs/RUN-20261001-01/SNAP-RUN-20261001-01.md) with 38 entities in `## Entities` and, in `## Files`, the hashes of the run folder's reports and staging files and of PB-20261001-01 (the manifest and the snapshot are left out, because steps 26 to 28 still write to the manifest). The manifest gets:
- `status: completed-with-limitations` and `completed: 2026-10-02`
- `current_step: 26` (27 and 28 follow)
- all 19 gates in `gates_passed`, with empty `gates_failed` and `gates_waived`

From then on, `runs/RUN-20261001-01/` and PB-20261001-01 are immutable: a later run's validation compares them with the `## Files` hashes (`RUN_IMMUTABLE`, QG-19).

**27. HTML report.** `python scripts/build-html-report.py <kb> --run RUN-20261001-01 --lang en` writes [`html/RUN-20261001-01.html`](example-knowledge-base/html/RUN-20261001-01.html). Its first screen shows the run as completed with limitations and DEC-0001 as the one open decision, with its route to REC-0001, GAP-0003 and the evidence. The page sits outside `runs/`, so it is not hashed and can be rebuilt. The manifest gets `current_step: 27`.

**28. Final summary.** The manifest gets `current_step: 28`; the validator exits 0. The message to the user:

> **Research run RUN-20261001-01: incremental, light. Completed with limitations.**
> Execution: parallel subagents (competitive, market, capability, review). The Voice of Customer perspective failed twice: the forum returned HTTP 503 and the issue tracker rate-limited the agents. User problems and requests were not reviewed this run.
>
> Most important findings:
> 1. Recurring tasks shipped in 2.4.0, so GAP-0001 is resolved (internal). Users have not yet confirmed that this solves UP-0001; that check is due next run.
> 2. Calendar sync is in open PR 212 and not released, so GAP-0002 is in progress (internal); its priority stays monitor.
> 3. Kanbanly 7.0 shipped offline mode for its mobile apps (external). GAP-0003 is strengthened, but its priority stays needs-validation because our own survey contradicts the need.
> 4. New market signal MS-0002: a direct competitor moved on offline access. No second source yet confirms the broader offline expectation (MS-0001).
> 5. Decision DEC-0001 (run the offline discovery spike BLC-0001) is still open with the product owner.
>
> Changes since RUN-20260901-01: 4 new, 5 strengthened, 1 changed, 1 resolved, 5 unchanged, 22 not reviewed.
> Gates: all 19 passed; none failed or waived. The limitation is the failed mandatory perspective.
> Start reading with the HTML report: `docs/research/product-intelligence/html/RUN-20261001-01.html`. The Markdown reports are in `docs/research/product-intelligence/runs/RUN-20261001-01/reports/`.

## Why the run is completed-with-limitations

A mandatory perspective failed, so the run cannot be `completed`, even though every gate passed. The validator enforces this: status `completed` requires empty `agents_failed`, `agents_unavailable` and `gates_waived`.

The limitation is stated in four places: the manifest, the quality report, the executive summary and the final message. The lead does not fill the gap with plausible text. The needs inventory shows the baseline rows marked as carried forward, and the delta report lists every untouched entity with its reason.
