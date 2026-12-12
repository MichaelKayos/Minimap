# Schema: Research run manifest (type `research-run`)

The manifest of one run: mode, depth, time window, progress (`current_step`), the state of every perspective and every quality gate. It is the single place that says how far a run got and the basis for resuming an interrupted run ([knowledge-management.md §10](../references/knowledge-management.md#10-run-manifest-and-resumption)). The lead updates it after each completed SOP step.

- **ID format:** `RUN-YYYYMMDD-NN` (regex `^RUN-\d{8}-\d{2}$`). Example: `RUN-20261211-01`.
- **Folder:** `runs/<RUN>/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `research-run`.
- **Template:** [`../templates/research-run.md`](../templates/research-run.md). Stored as `runs/<RUN>/<RUN>.md`.

## Fields

Rows mirror [`registry.json`](registry.json) exactly; field types are defined in [README.md](README.md#field-types).

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | Run ID: run start date and two-digit sequence of that day. |
| type | string | yes | Always `research-run`. |
| title | string | yes | Human-readable name, e.g. `Tallyboard incremental 2026-12-11`. |
| status | status | yes | Run status. |
| mode | enum:mode | yes | Run mode, see SKILL.md. |
| depth | enum:depth | yes | Run depth. |
| started | date | yes | Start date. |
| completed | date-or-none | yes | Completion date, or `none` while not finished. |
| previous_run | link-or-none | yes | Last `completed` or `completed-with-limitations` run, or `none`. |
| baseline | link-or-none | yes | Product baseline of this run, or `none` until step 4. |
| window_start | date-or-none | yes | Start of the research time window, or `none` for a baseline run without window. |
| window_end | date-or-none | yes | End of the research time window (normally the run date); `none` only until step 7 sets it. |
| focus | string | yes | Focus of a `focused` run (an ID like `CMP-0003` or a question); the literal `none` when `mode` is not `focused`. |
| execution | enum:execution | yes | How perspectives ran. |
| current_step | int | yes | SOP step last completed, 1 to 28. |
| agents_planned | string-list | yes | Agent keys planned for this run: `M`, fired `T` and `F` perspectives, and light-run conditional keys; never a `–` perspective. |
| agents_completed | string-list | yes | Agent keys whose staging file is `complete`. |
| agents_failed | string-list | yes | Agent keys whose retry also failed (staging `status: failed`, `attempt: 2`), or that failed without a retry when `execution.retry_failed_once` is false. |
| agents_unavailable | string-list | yes | Agent keys that could not run at all (no allowed sources, no access, a mandatory perspective disabled by configuration), with reason in the agent log. |
| agents_carried_forward | string-list | yes | Agent keys not run in this run (`–` for the mode, untriggered `T` or `F`, or a light-run conditional key whose trigger did not fire); their area is carried forward from the previous run. |
| gates_passed | string-list | yes | Gate IDs passed, e.g. `QG-01`. |
| gates_failed | string-list | yes | Gate IDs failed after the correction pass. |
| gates_waived | string-list | yes | Gate IDs waived, reason in the body. |
| config_file | string | no | Path of the configuration file used. |
| budget | string | no | Budget used, one line, e.g. `max 25 sources per agent, 1 follow-up round`. |
| tags | string-list | no | Free tags. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `planned` | Manifest created, not started. | `in-progress` |
| `in-progress` | Steps running. | `interrupted`, `failed`, `completed`, `completed-with-limitations` |
| `interrupted` | Stopped; resumable at `current_step + 1`. | `in-progress`, `failed` |
| `failed` | Terminal: abandoned, reason in the step log; never a `previous_run`. | none |
| `completed` | Terminal: all 19 gates passed, none waived, no mandatory perspective failed or unavailable; immutable. | none |
| `completed-with-limitations` | Terminal: finished with waived or failed gates or a failed or unavailable mandatory perspective; immutable. | none |

## Enums

- `mode`:
  - `baseline`
  - `incremental`
  - `focused`
  - `deep`
- `depth`:
  - `light`: weekly run
  - `standard`: monthly run
  - `deep`: quarterly or deep run
- `execution`:
  - `parallel-subagents`: every perspective ran as its own subagent
  - `sequential-disclosed`: perspectives ran one after another in one context; disclosed in reports
  - `mixed`: some in parallel, some sequential; the agent log says which

Mode definitions: [`../SKILL.md`](../SKILL.md#modes). Agent keys in the `agents_*` lists come from the registry enum `agent_key`: `strategy`, `market`, `competitive`, `voc`, `ux`, `capability`, `engineering`, `security`, `business`, `opportunity`, `review`. Gate IDs `QG-01` to `QG-19`: [quality-gates.md](../references/quality-gates.md).

## Relationships

- `previous_run` → the previous completed run manifest; `baseline` → this run's product-baseline (whose `run` points back).
- Snapshot, reports and staging files of the run link here through `run`.
- Every living note touched by the run links here through `last_run`.

## Body

Sections, their order and example lines: [`../templates/research-run.md`](../templates/research-run.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags and inline evidence links; run-bound notes have no `## History`): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

Which SOP step fills which section, and the line formats of `## Step log`, `## Agent log`, `## Merge map` and `## Waivers`: [research-sop.md](../references/research-sop.md) (conventions, steps 6, 7, 11, 13, 15 and 24) and [knowledge-management.md §10](../references/knowledge-management.md#10-run-manifest-and-resumption).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; links are quoted wikilinks.
- `validate-references.py`: every wikilink resolves; the ID is unique across the KB.
- `validate-research.py --run`: the run folder exists (`RUN_MISSING`) and holds the manifest `runs/<RUN>/<RUN>.md` (`RUN_MANIFEST_MISSING`) with `type: research-run` (`RUN_MANIFEST_TYPE`); without `--run` the newest run folder is checked, and a KB without run folders only gets `RUN_NONE` (warning); values in `agents_*` are `agent_key` values (`RUN_UNKNOWN_AGENT`) and values in `gates_*` are `QG-01` to `QG-19` (`RUN_UNKNOWN_GATE`); from `current_step` 9 every planned agent is in exactly one of completed, failed, unavailable or carried forward (`RUN_AGENT_UNACCOUNTED`; `review` from step 14) and staging files exist for `agents_completed` with `status: complete`; from step 7 every perspective marked `M` for the mode and depth in registry `perspectives` (the SKILL.md table) is in `agents_planned` and not in `agents_carried_forward` (`RUN_MANDATORY_PERSPECTIVE`; `incremental` with depth `deep` uses the standard column); from step 23 the reports required for the mode and depth (registry `required_reports`) exist (`RUN_REPORT_MISSING`) and, with `execution: sequential-disclosed`, the quality report contains the phrase `sequential-disclosed` (`RUN_SEQUENTIAL_UNDISCLOSED`); from step 25 every living note with `last_run` = the run has exactly one `## History` line for it (`RUN_HISTORY_MISSING`, `RUN_HISTORY_DUPLICATE`); files of earlier completed runs equal their snapshot's `## Files` table (`RUN_IMMUTABLE`); a finished run has a snapshot (`RUN_SNAPSHOT_MISSING`), a `completed` date (`RUN_COMPLETED_DATE`) and `current_step: 28` (`RUN_STEP`; `27` gives the warning `RUN_STEP_LEGACY`) with its page `html/<RUN>.html` (`RUN_HTML_MISSING`), and its status agrees with the gate and agent lists (`RUN_STATUS_GATES`; `RUN_GATES_UNACCOUNTED` warns when a `completed-with-limitations` run leaves a gate in no list); from step 11 a merge-map line whose confidence or kind differs from its staging finding carries `| lead: <field> <old> -> <new>, cause: <reason>`, and every `lead:` segment names a cause (`RUN_LEAD_CHANGE`, warning); a capability with `last_run` = the run matches its row in the run's baseline (`RUN_RELEASE_STATUS`); a completed run of a mode and depth in registry `gap_review_modes` warns on open gaps it did not review (`RUN_GAP_NOT_REVIEWED`). A run with status `failed` or `interrupted` is never compared for immutability and never used as previous run; a placeholder manifest for lost history ([SOP: previous state edge cases](../references/research-sop.md#previous-state-edge-cases)) therefore validates with `current_step: 0` and empty lists.

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `completed` requires `gates_failed: []`, `gates_waived: []`, `agents_failed: []`, `agents_unavailable: []` and all 19 gates in `gates_passed`; otherwise the final status is `completed-with-limitations` (or `failed`).
- `completed` and `completed-with-limitations` require `completed` set to a date and a snapshot (step 26), and `current_step: 28` once the HTML report is written (step 27) and the final summary is delivered (step 28); the validator is re-run only after step 28. Runs finished under the earlier 27-step procedure keep `current_step: 28`, which the validator accepts with a warning.
- `previous_run` never points at an `interrupted` or `failed` run.
- `execution: sequential-disclosed` must be stated in the quality report and the final summary.
- `focus` is the literal `none` exactly when `mode` is not `focused`.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: RUN-20261211-01
type: research-run
title: Tallyboard incremental 2026-12-11
status: completed
mode: incremental
depth: standard
started: 2026-12-11
completed: 2026-12-11
previous_run: "[[RUN-20261113-01]]"
baseline: "[[PB-20261211-01]]"
window_start: 2026-11-13
window_end: 2026-12-11
focus: none
execution: parallel-subagents
current_step: 28
agents_planned:
  - market
  - competitive
  - voc
  - capability
  - opportunity
  - review
agents_completed:
  - market
  - competitive
  - voc
  - capability
  - opportunity
  - review
agents_failed: []
agents_unavailable: []
agents_carried_forward:
  - strategy
  - ux
  - engineering
  - security
  - business
gates_passed:
  - QG-01
  - QG-02
  - QG-03
  - QG-04
  - QG-05
  - QG-06
  - QG-07
  - QG-08
  - QG-09
  - QG-10
  - QG-11
  - QG-12
  - QG-13
  - QG-14
  - QG-15
  - QG-16
  - QG-17
  - QG-18
  - QG-19
gates_failed: []
gates_waived: []
config_file: product.config.yaml
budget: max 25 sources per agent, 1 follow-up round
tags: []
---
```
