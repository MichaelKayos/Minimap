# Quality gates

The twelve gates checked in step 15, before an iteration may close. Each gate is checked, then either **passed**, **waived** (with a recorded reason), or **failed** (and disclosed). Results go into the iteration manifest lists `gates_passed`, `gates_waived`, `gates_failed` (every gate in exactly one list) and into the dossier's `## Limitations` for every waived or failed gate.

Two kinds of check:

- **Script:** `python scripts/validate-dossier.py <item-folder> [--iteration ITER-NN]` covers what [`research-record.md` §9](research-record.md#9-validation) lists. Output lines `path:line: LEVEL CODE message`; exit 0 ok, 1 errors, 2 usage. Usage in [`../README.md`](../README.md#validation); every code in [`../schemas/README.md`](../schemas/README.md#validation-codes). The **How** line of each gate names the codes that bear on it.
- **Manual:** the lead reads the named files against the pass criterion and writes one row per gate into the manifest's `## Gate results` table: gate, result, and a note with the evidence for the result (file and section) or the reason for a failure. Each waiver also goes into the manifest's `## Waivers`.

## Procedure

1. Run the script. Then check QG-01 to QG-11 manually in order.
2. For every failing gate, do **one correction pass**: fix the specific failing items (add the missing citation, tag an unbacked claim `[unknown]`, add the missing experiment, split the merged evidence), then re-check that gate. Re-run the script after any file change.
3. A gate still failing after its correction pass is waived (when allowed below and the failure is a known, explainable limitation) or recorded as failed.
4. Set the gate lists in the manifest.

**Waivers** need `quality.allow_waivers: true` (default) and a one-sentence reason naming what is missing and why it could not be fixed in this iteration ("no public source on how often the problem occurs exists; the proposed experiment tests it"). Never waivable: QG-01, QG-04, QG-11, QG-12 (registry `non_waivable_gates`). A waiver is not a pass: a waived gate closes the iteration `completed-with-limitations`.

**Quick mode.** QG-08 and QG-10 (registry `quick_waivable_gates`) are waivable only in a `quick` iteration, which writes no story proposals, runs at most one review round and writes experiments only for the riskiest value assumptions ([`../SKILL.md`](../SKILL.md#modes)). There they may be waived with the reason "quick mode: <what was not written>" without a correction pass, because the missing experiments and stories belong to the `standard` run a quick pass points to. In every other mode they pass or fail.

## Gates

### QG-01: Intake traceable

- **Check:** `intake.md` has `item_ref`, `item_version` and `read_on`, and its body holds the item text verbatim; the dossier's `item_ref` equals the intake's.
- **How:** script (intake frontmatter and file: `FILE_MISSING`, `FILE_READ`, `FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`, `FM_UNKNOWN_KEY`, `ID_MISMATCH`; the item text inside a closed fence: `FENCE_UNCLOSED`) + manual (body is the verbatim text, not a summary; `item_version` is `unknown` only when the tracker exposes no version, with that stated).
- **Pass:** all fields present and consistent.
- **Correction:** re-read the item through its adapter ([`tracker-adapters.md`](tracker-adapters.md)) and complete the intake.

### QG-02: Product context traceable, released vs planned

- **Check:** the dossier's `## Product context` names repository, branch and commit (equal to `repository_commit` in dossier and manifest); every related capability has a release status from the registry enum `release_status` ([`research-record.md` §4a](research-record.md#4a-capability-vocabulary)) and its basis, as defined in [`research-sop.md` step 4](research-sop.md#step-4-product-context).
- **How:** manual.
- **Pass:** commit recorded, or "repository not available" stated with the docs used instead; no capability called released on the basis of a roadmap, docs promise or open PR.
- **Correction:** re-check the capability at the commit; downgrade its status to what the basis supports.

### QG-03: Mandatory perspectives covered

- **Check:** every perspective mandatory for the mode (table in [`../SKILL.md`](../SKILL.md#perspectives-per-mode)) and every triggered one is in `agents_completed`, or in `agents_failed` / `agents_unavailable` with its area listed as not covered in `## Limitations`.
- **How:** script (`ITER_AGENT`, `STAGING_MISSING`, `STAGING_STATUS`, `ID_FORMAT` for a staging file name that is no agent key) + manual against the manifest and staging files (each completed one has `status: complete`).
- **Pass:** all planned perspectives (mandatory and triggered) completed. A failed or unavailable perspective is disclosed, and the decision inputs it owns are `unknown (perspective failed)`. For a **mandatory** one the gate is recorded as failed. For a **triggered** one the gate may be waived with a reason naming the perspective, its failure and the inputs left `unknown`; without a waiver it fails. Either way the iteration closes `completed-with-limitations`, because the validator requires `agents_failed` and `agents_unavailable` to be empty for `completed`.
- **Correction:** the single retry with narrower scope (step 7), if not already used.

### QG-04: Significant claims cite evidence

- **Check:** every claim in Summary, Findings, Assumptions, Recommendation, scope, stories and experiments carries a statement tag and either cites `(E-nnn)` or is `[unknown]` / `[hypothesis]`; every cited ID resolves to a register block that is not `withdrawn`.
- **How:** script (`CITE_UNRESOLVED`, `PROVISIONAL_LEAK`, `ID_DUPLICATE`, `ID_FORMAT`, `REF_UNKNOWN` for a search log; register blocks `EV_BLOCK`, `EV_FIELD`, `EV_ENUM`, `EV_DATE`, `EV_SOURCE`) + manual (claims without tag or citation; tag matches the evidence class per [`evidence-policy.md`](evidence-policy.md)).
- **Pass:** no untagged significant claim; no `[fact]` without evidence; no dangling citation.
- **Correction:** cite, downgrade the tag, or mark `[unknown]`.

### QG-05: Problem separated from the proposed solution

- **Check:** `## Framing` states problem hypothesis, users and desired outcome without naming the epic's solution; the epic's solution appears as one candidate in the opportunity tree beside at least one alternative (or a recorded reason why none exists).
- **How:** manual.
- **Pass:** the recommendation is argued from the problem and outcome, not from the solution's existence.
- **Correction:** rewrite the framing; add the alternative candidates found by the solutions perspective.

### QG-06: Evidence deduplicated, independence counted

- **Check:** no two `current` register blocks share an `origin_key` without one pointing at the other via `duplicate_of`; "confirmed" or "repeated" claims rest on at least `quality.min_independent_sources_for_confirmed` distinct origin keys.
- **How:** script (`EV_DUPLICATE_ORIGIN` for `origin_key`s equal after normalization without `duplicate_of`; `EV_DUPLICATE_OF`) + manual (independence: two articles quoting one survey are one origin).
- **Pass:** counts in the dossier match distinct origins.
- **Correction:** merge duplicates, lower the claim's confidence.

### QG-07: Contradictions and competing explanations

- **Check:** `## Contradictions and competing explanations` lists every contradiction found in step 9 and by the reviewer, each with resolution, competing explanation or open question; the main finding has at least one competing explanation considered.
- **How:** manual against staging files and the review verdicts.
- **Pass:** no contradiction silently dropped; "none found" only with the search for them described.
- **Correction:** add the missing entries; move unresolved ones to `## Open questions`.

### QG-08: Assumptions explicit, riskiest tested

- **Check:** every `A-nn` has kind, importance, evidence level and test; each high-importance assumption with evidence level `none` or `some` links an `EXP-nn` whose file exists with `assumptions` listing it.
- **How:** manual (method in [`discovery-methods.md`](discovery-methods.md)); the script checks experiment frontmatter and links (`ID_MISMATCH`, `REF_UNKNOWN` for an unknown A-nn, `EXP_OUTCOME`).
- **Pass:** no high-importance, weak-evidence assumption without an experiment.
- **Correction:** add the experiment or re-rate the assumption with cited evidence.

### QG-09: Recommendation explained

- **Check:** `## Recommendation` has decision, confidence, reasons citing findings, the conditions that would change it, next steps, and for `reshape` the proposed shape; frontmatter `recommendation` and `confidence` match the section and are not `pending`; a `quick` iteration does not recommend `go`.
- **How:** script (`RECOMMENDATION`) + manual against [`decision-framework.md`](decision-framework.md).
- **Pass:** a reader can trace the decision to findings and knows what would overturn it.
- **Correction:** complete the section; lower confidence when the reasons are thin.

### QG-10: Stories and experiments linked and marked for review

- **Check:** every story proposal cites evidence and opportunities, every experiment names its assumptions; all carry `requires_po_review: true`; the dossier links them.
- **How:** script (`PO_REVIEW`, `EXTERNAL_REF`, `ID_FORMAT`, `ID_MISMATCH`, `REF_UNKNOWN` for an O-nn or `depends_on` story) + manual (links and evidence make sense, story format per [`scoping-and-stories.md`](scoping-and-stories.md)).
- **Pass:** no orphan story or experiment.
- **Correction:** add links, or drop the unsupported story with a note.

### QG-11: Write-back only as authorized

- **Check:** the `## Write-back` record matches the outcome table in [`writeback-policy.md` §2](writeback-policy.md#2-outcome-table) for the run's `attended` value in the manifest (set in step 1, [`research-sop.md`](research-sop.md#step-1-load-configuration)); nothing outside the marker lines changed; no tracker items created without config flag and confirmation; an unattended run wrote to no external tracker.
- **How:** script (`WRITEBACK_REF`; `attended` a bool: `FM_VALUE`) + manual (re-read the target and compare outside the markers).
- **Pass:** the record and the target agree with the policy.
- **Correction:** none on the tracker without the user; an unauthorized change is reported to the user at once with the exact diff, and the gate fails.

### QG-12: Files validate

- **Check:** the script exits 0 for the item folder.
- **How:** script: every code in [`../schemas/README.md`](../schemas/README.md#validation-codes); the iteration-level ones are `ITER_GATE`, `ITER_WAIVER` (registry `non_waivable_gates`, `quick_waivable_gates`), `ITER_STATUS`, `ITER_FROZEN`, `ITER_LOCK` (`run_id`, `heartbeat`), `ITER_CONCURRENT` (at most one open iteration), and for the dossier `DOSSIER_SECTION` and, in a frozen copy, `FROZEN_LINK`.
- **Pass:** exit 0 (warnings allowed, listed in the note of its `## Gate results` row).
- **Correction:** fix every reported error, re-run.

## Iteration status

| Result | Manifest `status` |
|---|---|
| All twelve gates in `gates_passed`; `gates_failed`, `gates_waived`, `agents_failed` and `agents_unavailable` all empty | `completed` |
| A dossier exists, and at least one gate is waived or failed, or any perspective (mandatory or triggered) failed or was unavailable | `completed-with-limitations` |
| No dossier could be produced (item unreadable, run aborted before step 13) | `failed` |

The validator enforces the first two rows. A QG-01 or QG-12 failure that the correction pass cannot fix still closes `completed-with-limitations` with the gate in `gates_failed`, so a follow-up iteration can build on the dossier; the summary says so prominently.

The final summary to the user names every waived and failed gate.
