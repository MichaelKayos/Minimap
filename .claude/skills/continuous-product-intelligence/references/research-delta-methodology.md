# Research delta methodology

Owner of the delta classes (registry enum `delta`): what each class means, which one wins when several apply, how causes are attributed, and how the delta report is built. Used in SOP step 21 ([`research-sop.md`](research-sop.md)) and checked by QG-14 ([`quality-gates.md`](quality-gates.md)). The data contract (where `delta`, `last_run` and `## History` live) is [`knowledge-management.md`](knowledge-management.md) §4, §5, §7 and §11.

A delta class describes **what this run learned about an entity compared with the previous completed run**. It is separate from the lifecycle `status` (where the entity stands). Every entity the run touched gets exactly one delta class; every other entity keeps its previous value.

## 1. Delta classes

| Class | Definition | Typical evidence |
|---|---|---|
| `new` | The ID appears for the first time: it is in no earlier snapshot. | Minted in step 11 of this run. |
| `reopened` | A closed or dormant entity returned to an open status this run. | A resolved gap whose fix regressed; fresh complaints about an outdated problem. |
| `resolved` | The entity reached its "done" status this run (table §3): the problem or gap is addressed in a **released** product version, an opportunity delivered, a recommendation implemented. | Baseline shows `released`; for gaps `resolved_by` is set. |
| `superseded` | The entity was merged into or replaced by another; `superseded_by` points at the survivor. | Deduplication in step 11 or 17. |
| `outdated` | What the KB says is no longer valid: the evidence was retracted, refuted or aged without revalidation succeeding, and nothing replaced it. | Retracted source, refuted market signal, a product change that made the description wrong. |
| `no-longer-relevant` | Still true, but it no longer matters for this product: segment dropped, scope changed, competitor out of scope or discontinued. | Strategy change in vision docs, a decision note. |
| `requires-validation` | The KB cannot currently stand behind the entity: unresolved contradicting evidence, decisive evidence stale or unavailable, or a reviewer verdict asking for confirmation. | Contradiction in step 13; stale evidence in revalidation. |
| `weakened` | Support decreased: contradicting evidence, retracted or downgraded sources, lower confidence, severity or frequency, a competitor dropping the capability behind a gap. | New counter-evidence that does not (yet) invalidate it. |
| `strengthened` | Support increased: new **independent** evidence (a new `origin_key`), higher confidence, severity, frequency or independent-source count. | New reports from different origins. |
| `changed` | Content, relationships or status changed without changing the strength of support: retitled, recategorised, new links, `gap_type` corrected, gap moved to `in-progress`, a human decision recorded. | Baseline diff, decision notes, editorial corrections. |
| `unchanged` | The run reviewed the entity and found no change in status, content, evidence or scores. | Revalidation confirmed the evidence. |

## 2. Precedence

When several classes apply in one run, assign the first in this order:

`new` > `reopened` > `resolved` > `superseded` > `outdated` > `no-longer-relevant` > `requires-validation` > `weakened` > `strengthened` > `changed` > `unchanged`

Why this order:

1. **`new` is exclusive.** It applies only to first appearance; an entity without previous state cannot be compared, so no other class is meaningful. An entity found again after being closed is `reopened`, never `new`.
2. **Lifecycle transitions come next**, because they change whether the entity counts as open, which is what readers act on. `reopened` leads them: a regression or a returning problem must never hide behind any other class. `resolved` precedes `superseded` because the user-facing outcome matters more than the bookkeeping of a merge (the survivor carries the merge in its History). `outdated` precedes `no-longer-relevant` because a judgement of relevance rests on knowledge; if the knowledge itself became invalid, that is the primary message.
3. **`requires-validation` precedes the strength classes**, because it asks for action before the next decision. Mixed evidence (some new support, some contradiction) that the run could not resolve is `requires-validation`, not `strengthened`.
4. **`weakened` precedes `strengthened`**, so a drop in support is never masked by a simultaneous minor gain; the History line names both.
5. **`changed` precedes `unchanged`** trivially.

The delta report still lists every status change and every priority change in their own sections (§10), whatever class won. The History line names secondary classes in its text: `- 2026-12-11 [[RUN-20261211-01]] strengthened (external): two new independent reports ([[EV-0101]], [[EV-0107]]); also changed: status open → in-progress (internal, PR on the default branch).`

## 3. Status transitions and their delta class

A status change made this run implies the class below, unless a class higher in §2 applies. Statuses not listed for a type map to `changed` when entered.

| Type | Transition into | Delta |
|---|---|---|
| any type with `superseded` | `superseded` | `superseded` |
| gap | `resolved` | `resolved` |
| gap | `outdated` / `no-longer-relevant` | `outdated` / `no-longer-relevant` |
| gap | `open` or `validating` from `resolved`, `wont-address`, `outdated`, `no-longer-relevant` | `reopened` |
| gap | `validating`, `accepted`, `in-progress`, `wont-address` from an open status | `changed` |
| user-problem | `addressed` | `resolved` |
| user-problem | `confirmed` from `candidate` | `strengthened` |
| user-problem | `outdated` / `no-longer-relevant` | `outdated` / `no-longer-relevant` |
| user-problem | `candidate`, `confirmed` or `monitoring` from `addressed`, `outdated`, `no-longer-relevant` | `reopened` |
| feature-request | `addressed` | `resolved` |
| feature-request | `outdated` | `outdated` |
| feature-request | `open` or `monitoring` from `addressed`, `declined`, `outdated` | `reopened` |
| feature-request | `declined` | `changed` |
| opportunity | `delivered` | `resolved` |
| opportunity | `validated` from `validating` | `strengthened` |
| opportunity | an open status from `delivered`, `deferred`, `rejected` | `reopened` |
| opportunity | `deferred`, `rejected`, `prioritized`, `in-delivery` | `changed` |
| recommendation | `implemented` | `resolved` |
| recommendation | `accepted`, `rejected`, `deferred` | `changed` |
| backlog-candidate | `po-accepted`, `po-rejected`, `exported` | `changed` |
| decision | `decided`, `revisited` | `changed` |
| market-signal | `established` from `emerging` | `strengthened` |
| market-signal | `fading` | `weakened` |
| market-signal | `refuted` / `outdated` | `outdated` |
| market-signal | `emerging` or `established` from `fading`, `refuted`, `outdated` | `reopened` |
| competitor | `discontinued`, `out-of-scope` | `no-longer-relevant` |
| competitor | `active` or `watch` from `inactive`, `discontinued`, `out-of-scope` | `reopened` |
| competitor | `inactive`, `watch`, `emerging`, `active` (other moves) | `changed` |
| capability | `merged` | `superseded` |
| capability | `deprecated` | `no-longer-relevant` |
| segment | `validated` from `hypothesized` | `strengthened` |
| segment | `retired` | `no-longer-relevant` |
| evidence | `stale`, `unavailable` | `requires-validation` |
| evidence | `retracted` | `outdated` |
| evidence | `current` from `stale` or `unavailable` (revalidated, content unchanged) | `unchanged` |

Human-only statuses (knowledge-management §6) are entered only from a recorded decision (a `DEC` note with `status: decided`); their delta follows the table above (`changed`, or `resolved` for an `implemented` recommendation) with cause `internal` and the `DEC` note cited.

## 4. Mechanical and judgement classes

`python <skill_root>/scripts/generate-delta.py diff <kb> --run <RUN>` produces a draft from the previous snapshot and the current notes. It decides only what can be read from the data; the lead decides the rest.

| Listed by the script (mechanical) | Decided by the lead (judgement) |
|---|---|
| Lists IDs absent from the previous snapshot; the lead assigns `new` after confirming the ID is in no earlier snapshot (else `reopened` or a restored note). | `strengthened`: confirm that the added evidence is independent (new `origin_key`, not a repost, not reviewer-rejected) and actually supports the entity. |
| Lists status changes as old → new pairs; the lead applies §3 to derive `resolved`, `reopened`, `superseded`, `outdated` or `no-longer-relevant`. | `weakened`: counter-evidence often adds links, so evidence count is no guide. |
| `unchanged` candidates: hash, status and evidence count equal. | `requires-validation`: contradictions, stale decisive evidence, reviewer requests. |
| `strengthened` candidates: evidence count up. | `changed` vs `unchanged` when the hash differs only through editorial edits (typo, formatting): editorial-only is `unchanged`. |
| `changed` candidates: content hash differs. | The cause (§5) of every class. |

The script also lists **Weakened candidates** (evidence count or confidence down). That section is a mechanical draft, not a class: `weakened` stays the lead's judgement, because counter-evidence usually adds links instead of removing them. Confirm each candidate, and look for weakening the draft cannot see (new contradicting evidence, lower severity or frequency) among the content-changed entities.

A lead's class that contradicts the mechanical draft (for example `unchanged` although the evidence count rose because the new evidence was a duplicate) states the reason in the History line. Duplicates of one origin never make an entity `strengthened` (QG-08).

## 5. Cause attribution

Every delta class other than `unchanged` names a cause:

- **`internal`**: our product or our product decisions changed: the baseline diff of step 5 (release status of a capability changed, a PR was opened or merged, a release shipped, documentation of the product changed) or a recorded human decision (`DEC` note). Nothing else makes a cause internal.
- **`external`**: the outside world or our knowledge of it changed: competitor releases or pricing, market signals, regulation, new or retracted user evidence.
- **`method`**: the research method changed: configuration weights, capability taxonomy, a correction of an earlier run's error. Reported once for all affected entities.

When more than one applies, record the **primary** cause first and the secondary after `+`: `internal+external` for a gap moved to `in-progress` by a PR (primary) whose priority also rose because of new complaints (secondary). Primary is the cause without which the class would not have been assigned.

Where the cause is recorded: in the History line after the class, `<class> (<cause>)`, and in the Cause column of the delta report. There is no frontmatter field for it.

## 6. Not reviewed vs unchanged

- **Unchanged** means: this run looked at the entity (its `last_run` is this run, `last_reviewed` is today) and found nothing changed.
- **Not reviewed this run** means: the run did not look at the entity (its `last_run` is an earlier run). It keeps its previous `delta`, which therefore describes an older run. Reports never count it as unchanged.

To make the diff in step 21 tell the two apart, the lead sets `last_run` and `last_reviewed` on each note when updating or reviewing it in steps 16 to 20; step 25 then completes `delta` and the History line. Inventories whose perspective was not run in this mode and depth, or was carried forward (`agents_carried_forward`), are by definition not reviewed, unless the baseline diff touched them; the delta report says so per area.

## 7. Using the diff output

Run `python <skill_root>/scripts/generate-delta.py diff <kb> --run <RUN>` (to save the draft, pass `--out` with a path outside the KB, so the validators do not read it as a note) and work through its sections:

| Section | What the lead does |
|---|---|
| New | Confirm first appearance; assign `new`; check each has evidence (QG-03). |
| Status changes | Check the transition against §3 and against human-only statuses; check release status for `resolved` (QG-06). |
| Strengthened candidates (evidence count up) | Check independence by `origin_key`; assign `strengthened`, or `unchanged` / `changed` with a reason. |
| Weakened candidates (evidence count or confidence down) | Draft only (§4): confirm `weakened`, or assign `requires-validation`, `outdated` or `changed` with a reason. |
| Content changed | Read the change; assign `changed`, `weakened`, `strengthened` or `requires-validation`; editorial-only edits are `unchanged`. |
| Unchanged | Keep `unchanged` only for entities this run reviewed (§6). |
| Not reviewed | Leave `delta` as is; list in the delta report; flag entities due for revalidation (§9). |
| Missing (error: deleted note) | An entity of the previous snapshot has no note. This violates the permanence of IDs (QG-09). Restore the note (from Git, or rebuild it from the snapshot row and evidence) before continuing; record the restoration in the quality report. |

The draft is a working aid; the delta report is the deliverable.

## 8. Priority changes

Every change of `priority_class` or `attractiveness` against the previous snapshot is explained in the note and listed in the delta report, with the changed scores and their causes. The rule and the change-line format are owned by [`prioritization-framework.md`](prioritization-framework.md#8-priority-changes-between-runs). A priority change can happen with any delta class, including `unchanged` content when only the weights changed (cause `method`).

## 9. Revalidation and outdated evidence

1. In step 6, list evidence whose `last_reviewed` (the date it was last confirmed; at creation the retrieval date) is older than `evidence.freshness_days` for its area, most decisive first, up to `evidence.revalidate_per_run` items; a `deep` run revalidates all of it.
2. Revalidate by re-reading the source:
   - Content confirmed: keep the evidence note (its `retrieved` stays the original date), set `status: current` and its `last_reviewed` to today, update the dependants' `last_reviewed`; delta of dependants `unchanged` unless something else changed.
   - Content changed: create a new evidence note, set the old one `superseded` with `superseded_by`; reassess dependants (`strengthened`, `weakened` or `changed`).
   - Source gone: `status: unavailable` (keep `archived_url` if any); dependants whose decisive evidence is now unavailable or stale become `requires-validation`.
   - Source retracted or refuted: evidence `retracted`; dependants `weakened`, or `outdated` when nothing else supports them.
3. Evidence past its freshness threshold that was not revalidated is set `stale` and listed in the quality report; an entity is not set `outdated` only because its evidence is old (missing confirmation is not refutation).

## 10. The delta report

Built from [`../templates/research-delta-report.md`](../templates/research-delta-report.md) as `runs/<RUN>/reports/<RUN>-delta-report.md`; the template is the single source of its sections, their order and table columns. Content rules:

- **Comparison basis:** this run, the previous completed run and its snapshot, this baseline and the previous baseline. A baseline run states "no previous run" and lists every entity as `new`.
- **What was checked:** perspectives run and carried forward, time window, number of sources consulted.
- **Significant changes** (§11) come first: the few that matter most for decisions, each with class, cause and evidence.
- **Product changes** are the internal changes from the baseline diff and the entities they moved (gaps to `in-progress` or `resolved`, problems `addressed`); **competitor state changes** and the class sections carry the external ones.
- **New is not necessarily new in the market.** Each `new` competitor, capability or market signal says in its Explanation whether it is **newly discovered** (it existed before the window and the KB records it for the first time) or **newly launched** (evidence published inside the window shows it appeared then). Only newly launched entities count as market or competitive changes in the executive summary.
- **One section per delta class.** The Explanation names every status change as before → after, including items closed this run (they also appear under "recently closed" in the inventories) and reopened items; `Requires validation` says what must be validated and how.
- **Priority changes**, each with old and new class and the explanation of §8.
- **Not reviewed this run**, per area, with the run that last reviewed each entity and whether it is due for revalidation.
- **Corrections to earlier runs** (§12).

## 11. A run with no significant change

A change is significant when it is any class other than `unchanged`, any status change, or any priority change. A `strengthened` that only adds an independent source without changing confidence, severity, frequency or priority counts as significant but may be summarised in one line.

When a run finds no significant change:

- The delta report is short: the comparison basis, one explicit sentence `No significant change since [[RUN-<previous>]].`, the section "What was checked" (perspectives, questions, sources, time window), counts per class, "Not reviewed this run", and revalidation results.
- The executive summary says the same in one line and points to the delta report.
- Do not pad with restated old findings. "No change found" is a valid, useful result; it is only valid if the checked scope is stated.

## 12. Comparing with an older run, and corrections

- `generate-delta.py diff --previous <RUN>` compares with any earlier `completed` or `completed-with-limitations` run, for example the last `deep` run at a quarterly review or the run before a major release. Such a comparison is written as an extra section of the delta report, titled with both run IDs; it **never** changes the `delta` field of notes, which always refers to the immediately previous completed run.
- Entities minted after the older run appear as `new` in that comparison; entities the intermediate runs closed appear with their final status.
- Runs are immutable once completed (knowledge-management §11). An error found in an earlier run is corrected in the current notes with cause `method`, and listed under "Corrections to earlier runs" with the affected IDs and the wrong and corrected statements.
