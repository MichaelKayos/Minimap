# Quality gates

The 19 gates a run must pass before it counts as `completed`. They are evaluated in [SOP step 24](research-sop.md#step-24-validate), after the deliverables exist, and recorded in the run manifest (`gates_passed`, `gates_failed`, `gates_waived`) and in the gate table of the quality report. Gate IDs `QG-01` to `QG-19` and the short names in the headings below are fixed; other files refer to a gate as "QG-NN <short name>" (e.g. "QG-06 Released vs planned distinguished").

## How a gate is evaluated

- **Script checks** come from `python <skill_root>/scripts/validate-research.py <kb> --run <RUN>` (frontmatter codes `FM_*`, body tables `TABLE_*`, references `REF_*`, content rules `RES_*`, run-level checks `RUN_*`) and from `python <skill_root>/scripts/generate-delta.py` (`DELTA_*`). Usage and the full code list: [`../README.md`](../README.md#validation-tooling). A gate with a script check fails when the script reports an `ERROR` with one of the gate's codes; `WARN` lines go to the manual check. The codes named below are the ones each gate relies on. Codes that block the run itself rather than a gate: `RUN_MISSING`, `RUN_MANIFEST_MISSING`, `RUN_MANIFEST_TYPE` (no readable manifest: fix it before any gate is evaluated), `RUN_NONE` (warning: the KB has no run folder, run checks skipped), `DELTA_RUN_MISSING` (the run folder named to `generate-delta.py` does not exist) and `DELTA_PARSE` (`generate-delta.py` refuses while a note in an entity folder has frontmatter errors, is not UTF-8 or has the wrong type; fix the note, QG-17). An internal error of any script (exit 3) is a defect of the script, not a gate result: report it and evaluate the affected gates manually. `SELF_*` codes come only from `--self-check` on the skill package ([`../schemas/README.md`](../schemas/README.md#validation)) and never from a run.
- **Manual checks** are done by the lead, and for the gates marked "reviewer", with the critical reviewer's verdicts from step 14. A manual check follows the procedure written under the gate and records what was sampled.
- **Sampling** where a procedure says "sample": all items when there are 20 or fewer, else 20 items chosen to include every `high` confidence item, every item that changed priority class, and random others.

## Correction pass and outcome

1. A failing gate gets **one targeted correction pass** on exactly the failing items (no re-research of the whole run). Then re-evaluate the gate.
2. Still failing: **waive** it if the gate permits a waiver (see each gate) and `quality.allow_waivers` is `true`; otherwise it stays **failed**.
3. A waiver needs a reason that names the cause and the affected items, written in two places: a line under `## Waivers` in the manifest body (`- QG-04 waived: <reason>; affected: EV-0103, EV-0118`) and the gate table of the quality report. A waiver without a reason in both places counts as failed.
4. Never pass a gate by deleting findings that are true, or by writing plausible text where evidence is missing. Correct by downgrading to `[unknown]`/`[hypothesis]`, lowering confidence, or recording the limitation.

**Run status from gates** (set in SOP step 26; the validator checks the first two rows with `RUN_STATUS_GATES`, `RUN_SNAPSHOT_MISSING`, `RUN_COMPLETED_DATE` and, after step 28, `RUN_STEP` and `RUN_HTML_MISSING`; `RUN_GATES_UNACCOUNTED` warns when a `completed-with-limitations` run leaves a gate in none of the three lists):

| Status | Condition |
|---|---|
| `completed` | All 19 gates in `gates_passed`, none waived or failed, and no mandatory perspective of the mode in `agents_failed` or `agents_unavailable`. |
| `completed-with-limitations` | At least one gate waived, or failed with `quality.block_on_failed_gates: false`, or a mandatory perspective failed or unavailable. The limitations are listed in the quality report and the final summary. |
| `interrupted` | A gate remains failed (not waived) and `quality.block_on_failed_gates: true`: the run is not finalized; it resumes at step 24 after correction or waiver. |

## QG-01: Baseline current and traceable

- **Checks:** the run has a baseline note created by this run, and every capability release status in it has a basis.
- **How:** script: baseline frontmatter (`FM_*`), the `## Capability status` table (`TABLE_*`), and the manifest's `baseline` link (`REF_UNRESOLVED`). Whether the baseline belongs to this run and is current is manual: `commit` equals `git -C <path> rev-parse HEAD` of the inspected branch at inspection time (or `unknown` with reason); `inspected_on` is the run date; `release_basis` is set with its evidence in `## Repository`; every row has a non-empty Basis; `prs_considered` matches what `gh pr list` returned (or `gh unavailable` is in `sources_unavailable`). A capability table copied from the previous baseline passes only under the reuse rule of [SOP step 4](research-sop.md#step-4-product-baseline) (same commit and release, no PR state change, stated in `## Repository`).
- **Pass:** all of the above hold.
- **Typical failures:** baseline copied from the previous run although the commit or release changed; capability statuses taken from README claims without a basis; commit missing; merged work counted as released without a `default-branch` basis.
- **Correction:** re-run SOP step 4 actions for the missing items.
- **Waiver:** allowed when the repository or release information is not accessible; the affected capabilities must be `unverified` and the cause listed in `sources_unavailable`.

## QG-02: Mandatory perspectives covered or marked unavailable

- **Checks:** every perspective that is `M` for the mode/depth (and every fired `T`/`F`) ran to `complete`, or is in `agents_failed` or `agents_unavailable` with a reason in the Agent log.
- **How:** script: `RUN_MANDATORY_PERSPECTIVE` (a perspective that is `M` for the mode and depth in the registry's `perspectives` table is missing from `agents_planned` or is in `agents_carried_forward`; recording it as failed or unavailable instead passes), `RUN_AGENT_UNACCOUNTED` (a planned key in none of completed, failed, unavailable, carried forward), `RUN_STAGING_MISSING` and `RUN_STAGING_STATUS` (completed key without a `complete` staging file), `RUN_UNKNOWN_AGENT`. Manual: compare the trigger decisions in the Agent log (including mid-run triggers of step 9) with the `T` and `F` keys planned and carried forward; the table is in [`../SKILL.md`](../SKILL.md#perspectives-per-mode).
- **Pass:** no mandatory perspective is silently missing; every carried-forward key is `T`, `F` or `–` for the mode with its trigger decision logged.
- **Typical failures:** a mandatory perspective carried forward; a perspective's area written by the lead without a staging file.
- **Correction:** dispatch the missing perspective, or record it as unavailable with the reason.
- **Waiver:** not needed and not allowed: recording a perspective as failed or unavailable makes the gate pass (the run is then capped at `completed-with-limitations` by the perspective rule).

## QG-03: Findings have evidence

- **Checks:** every significant claim in living notes and reports cites an `EV` note; claims without evidence are tagged `[unknown]`, `[hypothesis]` or `[inference]` (with the evidence the inference rests on).
- **How:** script: `RES_NO_EVIDENCE` (a user problem, feature request, gap, opportunity, market signal, recommendation or backlog candidate in a non-terminal status has no `evidence` link). Manual (reviewer): sample `[fact]`, `[user-statement]` and `[signal]` statements in the executive summary and research report; each has an inline `[[EV-...]]` that actually supports it.
- **Pass:** script clean; no sampled statement unsupported.
- **Typical failures:** claims carried over from the previous run with no link; evidence that is about a different version or competitor.
- **Correction:** add the right link, or downgrade the statement's tag and confidence.
- **Waiver:** allowed only for items whose evidence was lost (source unavailable, `archived_url` none) and that are marked `requires-validation`.

## QG-04: Sources and publication dates traceable

- **Checks:** every `EV` note has `source_url`, `source_type`, `publisher`, `published` (date or `unknown`), `retrieved`, `origin_key`, and a body with the observed fact, interpretation and limitations.
- **How:** script: evidence frontmatter (`FM_MISSING_FIELD`, `FM_DATE`), `RES_EVIDENCE_DATES` (retrieved before published), `RES_STALE_EVIDENCE` (warning; it uses one `--freshness-days` value, so check the per-area intervals of [`evidence-policy.md` §8](evidence-policy.md#8-freshness-and-staleness) manually). Manual: sample evidence created this run; the URL resolves or `archived_url` is given; the `observed` text appears at the source; `published` is the source's date, not the retrieval date.
- **Pass:** script clean; sampled items traceable.
- **Typical failures:** `published` guessed; URL to a search result page instead of the source; quotes paraphrased as verbatim.
- **Correction:** re-open the source and fix fields; set `published: unknown` when the source shows no date.
- **Waiver:** allowed for sources that went offline after retrieval (status `unavailable`), with the item list.

## QG-05: Competitor capabilities assessed consistently

- **Checks:** for each competitor assessed this run, every capability in scope has a `## Competitor states` row with a state from [`capability-taxonomy.md`](capability-taxonomy.md), evidence and an `As of` date; the same rule was applied to every competitor (absence of evidence is `unknown`, not `not-available`; marketing claims alone are not `available`).
- **How:** script: the `## Competitor states` table of capability notes (`TABLE_MISSING` warning, `TABLE_COLUMNS`, `TABLE_ROW`, `TABLE_ENUM`, `TABLE_LINK`). Manual: pick the five capabilities with the most competitor rows; compare state vs evidence class per row; check the capability matrix report matches the notes.
- **Pass:** no row without evidence or date; no state stronger than its evidence.
- **Typical failures:** `not-available` from a failed search; `available` from a landing page; matrix report out of sync with notes.
- **Correction:** set `unknown` or re-verify from first-party docs, release notes or the product.
- **Waiver:** allowed for competitors whose docs are not public, with the affected competitors named.

## QG-06: Released vs planned distinguished

- **Checks:** no roadmap item, documentation claim, open PR or merged-unreleased change is treated as released; gap and capability statuses follow the baseline.
- **How:** script: `RES_CAPABILITY_STATE` (a capability's `product_state` contradicts its `product_release_status`, e.g. `available` with `implemented-unreleased`), `RES_RESOLVED_BY` (a resolved gap without `resolved_by`), `RES_RESOLVED_BASELINE` (`resolved_by` names no existing baseline), `RES_RESOLVED_NOT_RELEASED` (a resolved gap's linked capability is not `released` in that baseline), and `RUN_RELEASE_STATUS` (a capability with `last_run` = this run whose `product_release_status` differs from its row in this run's baseline `## Capability status` table, or that has no row there, e.g. a capability minted this run and not added to the draft baseline, [SOP step 16](research-sop.md#step-16-competitor-and-capability-inventories)). Manual: for every gap linked to an open PR, status is `in-progress`, not `resolved`; the baseline's `release_basis` fits its evidence.
- **Pass:** no inconsistency.
- **Typical failures:** gap resolved by an open PR; product state `available` while release status is `implemented-unreleased`.
- **Correction:** apply the rules of [SOP step 5](research-sop.md#step-5-product-changes).
- **Waiver:** not allowed.

## QG-07: Problems separated from solutions

- **Checks:** user problems describe the problem and outcome, not a feature; requested solutions are feature requests linked to problems; opportunities hold no implementation requirements; solutions live in recommendations and backlog candidates.
- **How:** manual (reviewer): read the titles and first paragraph of every `UP`, `OPP` created or changed this run; a title that names a feature ("Add dark mode") fails.
- **Pass:** none fails.
- **Typical failures:** problem notes named after requests; opportunities with acceptance criteria.
- **Correction:** rewrite as problem statement or JTBD; move the solution into an `FR` or recommendation and link.
- **Waiver:** not allowed.

## QG-08: Findings deduplicated

- **Checks:** no two open notes describe the same entity; repeated reports of one original statement count once.
- **How:** script: `RES_DUPLICATE_ORIGIN` (warning: two evidence notes share an `origin_key` without `duplicate_of`), `RES_REPO_ORIGIN` (warning: a file of the own repository not keyed `repo:<path>`, or keyed with a commit), `RES_INDEPENDENT_SOURCES` (warning: `independent_sources` exceeds the distinct origins of its evidence), `REF_TARGET_MISSING`, `REF_SUPERSEDED_STATUS`. Manual: group evidence by `origin_key` and confirm `independent_sources` counts distinct origins; scan titles of open `UP`, `FR`, `GAP`, `OPP`, `CMP` for near-duplicates (same subject, overlapping evidence).
- **Pass:** no unmerged duplicate; counts match.
- **Typical failures:** the same complaint from two perspectives as two problems; one blog post quoted by five aggregators counted as five sources.
- **Correction:** merge (`status: superseded`, `superseded_by`), recount.
- **Waiver:** not allowed; when identity is uncertain, keep both with `related` and an open question, which passes.

## QG-09: Historical IDs preserved

- **Checks:** every ID in the previous snapshot still exists as a note; no ID reused or renumbered; no provisional IDs outside staging files and the manifest's merge map; deleted notes absent.
- **How:** script: `REF_DUPLICATE_ID`, `REF_PROVISIONAL_ID`, `FM_ID_MISMATCH`; `python <skill_root>/scripts/generate-delta.py diff <kb> --run <RUN>` reports `DELTA_MISSING` for every ID of the previous snapshot whose note is gone. Manual: IDs minted this run are above the highest number in inventories and snapshots.
- **Pass:** script clean and no missing IDs.
- **Typical failures:** a merged duplicate deleted instead of superseded; IDs minted without counting snapshot IDs.
- **Correction:** restore the note (from Git or the snapshot row) with a terminal status.
- **Waiver:** not allowed.

## QG-10: Contradictory evidence documented

- **Checks:** every contradiction found in step 13 or by the reviewer has a resolution, alternative interpretation or open question; contradicting evidence is linked (`contradicting_evidence` on problems) and appears in the quality report.
- **How:** manual (reviewer): compare the reviewer's contradiction list with the manifest `## Contradictions` and the quality report.
- **Pass:** every contradiction is recorded.
- **Typical failures:** the weaker side silently dropped.
- **Correction:** add the record.
- **Waiver:** not allowed.

## QG-11: Uncertainty explicit

- **Checks:** every entity has a `confidence` per the anchors of [`evidence-policy.md`](evidence-policy.md); unknown values are `unknown`, not guessed; reports carry statement tags and a limitations section; a run with `execution: sequential-disclosed` or `mixed` discloses it in the quality report; sources with embedded instructions are listed and their evaluative claims capped.
- **How:** script: `FM_ENUM`, `FM_MISSING_FIELD`, `FM_EMPTY_VALUE` (empty instead of `unknown`), `RUN_SEQUENTIAL_UNDISCLOSED` (the quality report of a sequential or mixed run lacks the token `sequential-disclosed`), `RUN_LEAD_CHANGE` (warning: the merge map changes a perspective's confidence or kind without `lead: ..., cause: ...`). Manual: sample statements; confidence matches the anchors and ceilings (e.g. `high` needs independent verified sources; comparative and embedded-instruction sources cap at `low`).
- **Pass:** no sampled overclaim; limitations section present in research and quality reports.
- **Typical failures:** everything `medium`; empty fields instead of `unknown`.
- **Correction:** re-grade confidence against the anchors.
- **Waiver:** not allowed.

## QG-12: Recommendations strategically aligned

- **Checks:** each recommendation states its relation to vision and strategy (from `product.vision_docs`), answers the nine decision questions, and is not justified by competitor parity alone. Product commitments stay with the product owner: every human-only status and priority class of any type ([knowledge-management §6](knowledge-management.md#6-lifecycle-statuses)) is backed by a decided `DEC`.
- **How:** script: `RES_NO_DECISION` (a human-only status or priority class on any type without a decided `DEC` that names the note itself, [knowledge-management §6](knowledge-management.md#6-lifecycle-statuses)), `RES_DECISION_SOURCE` (a decided `DEC` without `decided_by` or `decision_source`). Manual (reviewer): read every recommendation created or changed this run; check the strategy section cites the vision doc or the strategy perspective's evidence, and that a parity-only recommendation is marked `needs-validation` or `low-priority`.
- **Pass:** all recommendations meet it.
- **Typical failures:** "competitor X has it" as the sole reason; strategy section empty.
- **Correction:** add the alignment reasoning or downgrade the priority class.
- **Waiver:** allowed when no vision or strategy document exists, with "strategy unknown" stated in every affected recommendation; never for `RES_NO_DECISION` or `RES_DECISION_SOURCE`.

## QG-13: Priorities explainable

- **Checks:** every open gap and opportunity has ten scores (0 to 3 or `unknown`), attractiveness, priority class and a one-line rationale; every priority class change since the previous run has a reason in the delta report.
- **How:** script: score and enum fields valid (`FM_ENUM`, `FM_MISSING_FIELD`). Manual: the lead's priority sanity check after [SOP step 20](research-sop.md#step-20-prioritize) (comparable items have consistent classes, every class change has a change line); then recompute attractiveness for a sample with the weights of [`prioritization-framework.md`](prioritization-framework.md) and the manifest's `## Weights`; check rationale and change reasons.
- **Pass:** recomputation matches; no change without reason.
- **Typical failures:** invented reach or effort; class changed without explanation.
- **Correction:** recompute; set unsupported scores to `unknown`.
- **Waiver:** not allowed.

## QG-14: Deltas complete

- **Checks:** every entity with `last_run` = this run has a final delta class and cause (`external`, `internal` or `method`) and exactly one History line for this run; entities not looked at are reported as "not reviewed this run"; the delta report covers all of them.
- **How:** script: `delta` valid (`FM_ENUM`), `RUN_HISTORY_MISSING` and `RUN_HISTORY_DUPLICATE` (no or several History lines for this run on a note with `last_run` = this run), `RUN_GAP_NOT_REVIEWED` (warning: a completed run of a mode and depth in the registry's `gap_review_modes` left an open gap with an older `last_run`), and from `generate-delta.py diff` the `## Declared vs mechanical` table (a declared `delta` the mechanical class contradicts) and `DELTA_MISSING`. Manual: compare the `generate-delta.py diff` output with the delta report; every ID in the diff appears with the same or a justified class.
- **Pass:** no entity missing; causes assigned.
- **Typical failures:** `unchanged` used for notes not reviewed; cause missing for resolved gaps.
- **Correction:** complete the delta report and notes.
- **Waiver:** not allowed.

## QG-15: No invented facts

- **Checks:** no figure, competitor, quote, date, capability, user count, market size or price without evidence.
- **How:** manual (reviewer): sample every number, quote and named competitor in the executive summary and research report, and every new `CMP` note; each traces to an EV note whose `observed` text contains it.
- **Pass:** nothing untraceable.
- **Typical failures:** market sizes from memory; a quote paraphrased into a verbatim one; a competitor that does not exist.
- **Correction:** remove or replace by `[unknown]`; record in the quality report.
- **Waiver:** not allowed.

## QG-16: Backlog items linked to evidence

- **Checks:** every backlog candidate has `status: proposal` (or a human status backed by a decided `DEC`, checked under QG-12), `requires_po_review: true`, a `candidate_kind`, a `recommendation` link, `problems` and non-empty `evidence`; a `delivery` candidate meets the bar of [`opportunity-management.md` §7](opportunity-management.md#7-no-premature-conversion); an `exported` candidate has `external_ref`.
- **How:** script: `RES_PO_REVIEW` (`requires_po_review` not true), `RES_DELIVERY_UNVALIDATED` (a `delivery` candidate whose recommendation is `needs-validation` or `unassessed`, or whose confidence is below `medium`), `RES_EXTERNAL_REF` (`exported` without `external_ref`), `RES_NO_EVIDENCE` (no evidence). Manual: every candidate links a recommendation and at least one problem; a `discovery` candidate describes learning, not product behaviour.
- **Pass:** script clean.
- **Typical failures:** candidate set `po-accepted` without a decision note; no evidence.
- **Correction:** fix the fields or drop the candidate to a recommendation-only state.
- **Waiver:** not allowed.

## QG-17: Frontmatter valid

- **Checks:** every note in the KB parses as the flat subset, carries all required fields with valid enums, dates and quoted wikilinks, and its ID equals its filename.
- **How:** script: all `FM_*` codes (`validate-frontmatter.py`, also run by `validate-research.py`): parsing `FM_MISSING`, `FM_UNTERMINATED`, `FM_SYNTAX`, `FM_KEY_FORMAT`, `FM_DUPLICATE_KEY`, `FM_INDENT`, `FM_TAB`, `FM_COMMENT`, `FM_CHAR`, `FM_ENCODING`, `FM_QUOTE`, `FM_NEEDS_QUOTES`, `FM_UNQUOTED_WIKILINK`, `FM_INLINE_LIST`, `FM_NESTED_MAP`, `FM_MULTILINE`, `FM_NULL`, `FM_ANCHOR`, `FM_EMPTY_VALUE`; fields `FM_MISSING_FIELD`, `FM_UNKNOWN_TYPE`, `FM_UNKNOWN_FIELD` (warning), `FM_TYPE`, `FM_DATE`, `FM_LINK`, `FM_STATUS`, `FM_ENUM`, `FM_REGISTRY` (a registry defect); IDs `FM_ID_FILENAME`, `FM_ID_FORMAT`, `FM_ID_MISMATCH`. Meanings: [`../schemas/README.md`](../schemas/README.md#validation).
- **Pass:** no `ERROR`.
- **Typical failures:** unquoted wikilinks; inline lists; a status from another type.
- **Correction:** fix the notes.
- **Waiver:** not allowed.

## QG-18: Links resolve

- **Checks:** every wikilink in the KB resolves to a note; IDs unique; `superseded_by` and `duplicate_of` targets exist.
- **How:** script: all `REF_*` codes (`validate-references.py`, also run by `validate-research.py`): `REF_UNRESOLVED`, `REF_DUPLICATE_ID`, `REF_WRONG_FOLDER`, `REF_PROVISIONAL_ID`, `REF_TARGET_MISSING`, `REF_SELF`, `REF_SUPERSEDED_STATUS` (warning), `REF_UNDISCOVERED` (warning: a typed note outside the registry folders, which no check reads).
- **Pass:** no `ERROR`.
- **Typical failures:** links to provisional IDs; links to notes minted but never written.
- **Correction:** write the missing note or fix the link.
- **Waiver:** not allowed.

## QG-19: Historical snapshots preserved

- **Checks:** this run's snapshot exists; every earlier completed run still has its snapshot, manifest, reports and baseline unchanged. In step 24 only the earlier runs are checked; this run's snapshot is checked by the validator re-run in [SOP step 28](research-sop.md#step-28-final-summary), and a failure there moves QG-19 from `gates_passed` to `gates_failed`.
- **How:** script: `RUN_SNAPSHOT_MISSING` (this run, once finished), `DELTA_SNAPSHOT_MISSING` (the previous run, from `generate-delta.py diff`), `RUN_IMMUTABLE` (a file of an earlier completed run, staging files and reports included, or its baseline differs from, was added after, or is missing from the `## Files` table of its snapshot; runs with status `failed` or `interrupted`, placeholder runs included, are not compared) and `RUN_IMMUTABLE_UNCHECKED` (warning: an earlier snapshot has no `## Files` table); `generate-delta.py snapshot` refuses to overwrite the snapshot of a completed run (`DELTA_IMMUTABLE`) unless `--force` repairs a snapshot the script wrote wrongly. The run manifest is not in the `## Files` table, because steps 26 to 28 still change it ([knowledge-management §11](knowledge-management.md#11-snapshots-and-immutability)). For snapshots without a `## Files` table and for run manifests, the check is manual: with Git, `git diff --stat <commit of the previous run's KB commit> -- runs/ baselines/` shows no changes to earlier runs' files (new files of this run only); without Git, compare each earlier snapshot's row count and entity IDs with the delta report of the run that followed it.
- **Pass:** nothing earlier changed.
- **Typical failures:** a correction written into an old report instead of the current delta report.
- **Correction:** restore the old file (Git); record the correction in this run's delta report.
- **Waiver:** allowed only when an earlier snapshot was already missing before this run (record which); never for changes made by this run.
