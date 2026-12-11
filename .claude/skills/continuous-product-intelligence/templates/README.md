# Templates

Starting points for every note and report the research lead writes into the knowledge base (KB). Copy a template to the path in the table, replace the placeholders, and keep the section order. The data contract is [`../references/knowledge-management.md`](../references/knowledge-management.md); fields and allowed values are in [`../schemas/registry.json`](../schemas/registry.json) and the schema document of each type under [`../schemas/`](../schemas/). This README holds the filling guidance so that the templates themselves carry only content that may stay in a KB note.

## Entity and run notes

| Template | Type | KB path | Filled in SOP step |
|---|---|---|---|
| [`research-run.md`](research-run.md) | `research-run` | `runs/<RUN>/<RUN>.md` | Created in 2; updated after every step; final status and gate lists in 26 |
| [`product-baseline.md`](product-baseline.md) | `product-baseline` | `baselines/PB-<date>-<nn>.md` | 4 (capability status), 5 (product changes); `status: final` before step 8 |
| [`staging.md`](staging.md) | `staging` | `runs/<RUN>/staging/STG-<RUN>-<agent_key>.md` | 9 by each perspective; 14 by `review`; 15 for follow-up attempts |
| [`evidence.md`](evidence.md) | `evidence` | `evidence/EV-NNNN.md` | Minted in 11 from staging evidence candidates; revalidated in 6 and 9 when due |
| [`competitor-profile.md`](competitor-profile.md) | `competitor` | `competitors/CMP-NNNN.md` | 11 (mint), 16 |
| [`capability.md`](capability.md) | `capability` | `capabilities/CAP-NNNN.md` | 4 (product state), 11 (mint), 16 (competitor states) |
| [`user-problem.md`](user-problem.md) | `user-problem` | `user-problems/UP-NNNN.md` | 11 (mint), 17 |
| [`feature-request.md`](feature-request.md) | `feature-request` | `feature-requests/FR-NNNN.md` | 11 (mint), 17 |
| [`segment.md`](segment.md) | `segment` | `segments/SEG-NNNN.md` | 11 (mint), 17 |
| [`market-signal.md`](market-signal.md) | `market-signal` | `market-signals/MS-NNNN.md` | 11 (mint), 19 |
| [`product-gap.md`](product-gap.md) | `gap` | `gaps/GAP-NNNN.md` | 18; scores and priority in 20 |
| [`opportunity.md`](opportunity.md) | `opportunity` | `opportunities/OPP-NNNN.md` | 19; scores and priority in 20 |
| [`recommendation.md`](recommendation.md) | `recommendation` | `recommendations/REC-NNNN.md` | 22 |
| [`proposed-backlog-item.md`](proposed-backlog-item.md) | `backlog-candidate` | `backlog-candidates/BLC-NNNN.md` | 22 |
| [`product-decision.md`](product-decision.md) | `decision` | `decisions/DEC-NNNN.md` | Whenever a human decision is found, at the latest in 3 (load previous state) |

Steps 21 and 25 touch every living note again: `delta`, `last_run`, `last_reviewed` and one new `## History` line. The snapshot (`SNAP-<RUN>.md`) has no template; `python <skill_root>/scripts/generate-delta.py snapshot` writes it in step 26.

## Reports

All reports have type `report` and live at `runs/<RUN>/reports/<RUN>-<report_kind>.md`; they are written in step 23 from the living inventories after steps 16 to 22. Which reports a mode requires is listed in [SOP step 23](../references/research-sop.md#step-23-deliverables): an incremental run at light depth requires only the executive summary, the delta report and the quality report, plus the inventories and the capability matrix whose area changed.

| Template | `report_kind` | Built from |
|---|---|---|
| [`executive-summary.md`](executive-summary.md) | `executive-summary` | All reports of the run; at most `reporting.executive_summary_max_items` items per section |
| [`research-report.md`](research-report.md) | `research-report` | All inventories, baseline, manifest; 24 sections |
| [`research-delta-report.md`](research-delta-report.md) | `delta-report` | Step 21 and `python <skill_root>/scripts/generate-delta.py diff` |
| [`product-scorecard.md`](product-scorecard.md) | `scorecard` | All inventories, previous scorecard |
| [`capability-matrix.md`](capability-matrix.md) | `capability-matrix` | Capability notes (`## Competitor states`), baseline |
| [`gap-inventory.md`](gap-inventory.md) | `gap-inventory` | Gap notes |
| [`needs-inventory.md`](needs-inventory.md) | `needs-inventory` | User problem and feature request notes |
| [`opportunity-inventory.md`](opportunity-inventory.md) | `opportunity-inventory` | Opportunity notes |
| [`backlog.md`](backlog.md) | `backlog` | Backlog candidate notes, decisions |
| [`research-quality-report.md`](research-quality-report.md) | `quality-report` | Manifest, staging files, gate results of step 24 |

## Filling rules

1. **IDs and filenames.** Replace `NNNN` with the next free number (step 11, [`../references/knowledge-management.md`](../references/knowledge-management.md#3-identifiers)) and `YYYYMMDD-NN` with the run ID. The filename equals `id`. Replace the title in `title` and in the `# <ID> <title>` heading together. When the note has `aliases`, its first entry is the current title, so Obsidian finds the note by name; after a retitle, keep the old title as a further alias ([knowledge-management §4](../references/knowledge-management.md#4-frontmatter-rules)).
2. **Placeholders.** `YYYY-MM-DD` becomes an ISO date; `unknown` and `none` stay when the value is not known; `unassessed`, `unclassified`, `unverified` and `unknown` are the not-yet-assessed enum values and are replaced once evidence supports a value. Never leave a required key out or empty.
3. **Lists.** Empty lists stay `[]`. Filled lists are block lists of quoted wikilinks (`- "[[EV-0012]]"`).
4. **Optional single links and values** (`superseded_by`, capability and opportunity `parent`, feature request and evidence `duplicate_of`, the `decision` link of gap, feature request, opportunity, recommendation and backlog candidate, evidence `claim_kind`, baseline `release_basis`) are not in the templates because they have no empty value; add the key only when it has a target. `resolved_by` (gap) is added when the gap is resolved.
5. **Human-only statuses.** Templates start at `proposal` (backlog candidate) and `proposed` (recommendation, decision). Change them only from a recorded decision ([`../references/knowledge-management.md`](../references/knowledge-management.md#6-lifecycle-statuses)). The banner line of the backlog candidate and the backlog report stays in every version.
6. **Body.** Every example line shows a statement tag (`[fact]`, `[user-statement]`, `[signal]`, `[observation]`, `[inference]`, `[hypothesis]`, `[recommendation]`, `[unknown]`; definitions in [`../references/evidence-policy.md`](../references/evidence-policy.md)). Replace the example lines; a section with nothing to say gets `- [unknown] none found` or `- [unknown] not assessed this run`, never a deletion.
7. **Tables with fixed columns.** `## Competitor states` (capability) and `## Capability status` (baseline) keep their header exactly; the validators check the enum column and the wikilink columns. Link cells hold unquoted wikilinks.
8. **History.** Living notes end with `## History`, newest line first, appended and never rewritten. Run manifests, baselines, staging files and reports have no history section; they become immutable when the run completes.
9. **Staging.** Keep the five sections of [`staging.md`](staging.md) in order and the bullet keys verbatim; provisional IDs (`VOC-F001`, `VOC-E001`) appear only in staging and in the merge map of the run manifest. Repeat the `### <AGENTKEY>-F<nnn>` and `### <AGENTKEY>-E<nnn>` blocks per finding and evidence candidate. `claim_kind` appears only on vendor-published candidates. A sensitive finding carries the sub-bullet `sensitive: true` under `notes` and one sentence, nothing more ([`../references/evidence-policy.md`](../references/evidence-policy.md#12-sensitive-findings)).
10. **Reports.** Keep every numbered section of the research report and executive summary. A focused run keeps all 24 research report sections and marks those outside the focus `- [unknown] outside the focus of this run`. Report sections without entries say so in one line. Priority classes, scores and attractiveness follow [`../references/prioritization-framework.md`](../references/prioritization-framework.md); delta classes and causes follow [`../references/research-delta-methodology.md`](../references/research-delta-methodology.md); capability states and classes follow [`../references/capability-taxonomy.md`](../references/capability-taxonomy.md); gate names and evaluation follow [`../references/quality-gates.md`](../references/quality-gates.md).
11. **Delta report in a baseline run.** State "No previous run" in `## Comparison basis`, list every entity under `## New`, and leave the other class sections with `- [fact] none (baseline run)`.
12. **Run-specific lines.**
    - Product baseline `## Repository`: the release basis with its evidence; an MVP without releases has `release: none`, with `release_basis: default-branch` when evidence shows users get the default branch (deploy on every merge), else `tagged-release`. When the capability table is reused, add "Unchanged since [[PB-…]]: same commit and release, no PR state change" ([SOP step 4](../references/research-sop.md#step-4-product-baseline)).
    - Run manifest `## Step log`: steps 16 to 25 list the IDs they wrote.
    - User problem `## Severity and frequency rationale`: one frequency record line per run that recomputed it ([`../references/user-research-methodology.md`](../references/user-research-methodology.md#frequency-classes)).
    - Backlog candidate `## Priority`: kind, class, attractiveness, confidence, effort and the recommendation's rationale line; a `discovery` candidate says what it finds out and what that decides ([`../references/opportunity-management.md`](../references/opportunity-management.md#7-no-premature-conversion)).
    - Quality report `## Execution type`: for `sequential-disclosed` or `mixed`, the sentence of [SOP: Sequential fallback](../references/research-sop.md#sequential-fallback) replaces the line. `## Sensitive findings` gives the count only. `## Decisions awaiting the product owner` lists proposed `DEC` notes and open recommendations with their age.
    - Executive summary `## 9`: one line per open proposed `DEC`, oldest first, or `none`.
    - Delta report: a new competitor, capability or market signal says whether it is newly discovered or newly launched.
    - Needs inventory `Inherited priority`: the highest priority class among the gaps and opportunities that address the request's problems, with its source, or `none`.
    - Opportunity inventory: `## Unattached opportunities` with the reason each has no place in the tree; `## Tree changes since the previous run`, or `none`.
13. **Scorecard.** The four levels and their anchors are fixed by the template; assign a level only when the cited evidence meets its anchor, else `Insufficient evidence`. Never add numbers, averages or totals.
14. **Validate** each filled note with `python <skill_root>/scripts/validate-frontmatter.py <path>` and the run with `python <skill_root>/scripts/validate-research.py <kb> --run <RUN>` (step 24).
