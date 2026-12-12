# Schema: Report (type `report`)

One note per deliverable of a run, of one of ten kinds (`report_kind`). Reports are built from the templates in [`../templates/`](../templates/) and reference entities by wikilink. Which kinds a mode requires is defined in [research-sop.md](../references/research-sop.md) (step 23). Reports of a completed run are immutable.

- **ID format:** `RUN-YYYYMMDD-NN-<report_kind>` (regex `^RUN-\d{8}-\d{2}-[a-z-]+$`). Example: `RUN-20261211-01-delta-report`.
- **Folder:** `runs/<RUN>/reports/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `report`.
- **Template:** per `report_kind`, see the table under Enums. Stored as `runs/<RUN>/reports/<ID>.md`.

## Fields

Rows mirror [`registry.json`](registry.json) exactly; field types are defined in [README.md](README.md#field-types).

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | Run ID plus `-` plus the report kind. |
| type | string | yes | Always `report`. |
| title | string | yes | Human-readable name, e.g. `Tallyboard delta report 2026-12-11`. |
| status | status | yes | `draft` until step 23 is complete, then `final`. |
| report_kind | enum:report_kind | yes | Kind of report; equals the ID suffix. |
| run | link | yes | Run the report belongs to. |
| created | date | yes | Date written. |
| tags | string-list | no | Free tags. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `draft` | Being written. | `final` |
| `final` | Complete; immutable after the run is completed. | none |

## Enums

- `report_kind`: `executive-summary`, `research-report`, `delta-report`, `scorecard`, `gap-inventory`, `needs-inventory`, `capability-matrix`, `opportunity-inventory`, `backlog`, `quality-report`.

Templates per `report_kind`:

| report_kind | Template |
|---|---|
| `executive-summary` | [`executive-summary.md`](../templates/executive-summary.md) |
| `research-report` | [`research-report.md`](../templates/research-report.md) |
| `delta-report` | [`research-delta-report.md`](../templates/research-delta-report.md) |
| `scorecard` | [`product-scorecard.md`](../templates/product-scorecard.md) |
| `gap-inventory` | [`gap-inventory.md`](../templates/gap-inventory.md) |
| `needs-inventory` | [`needs-inventory.md`](../templates/needs-inventory.md) |
| `capability-matrix` | [`capability-matrix.md`](../templates/capability-matrix.md) |
| `opportunity-inventory` | [`opportunity-inventory.md`](../templates/opportunity-inventory.md) |
| `backlog` | [`backlog.md`](../templates/backlog.md) |
| `quality-report` | [`research-quality-report.md`](../templates/research-quality-report.md) |

## Relationships

- `run` → the run manifest.
- Bodies link entities by wikilink (`[[GAP-0004]]`), never by provisional ID.

## Body

Starts with `# <ID> <title>` and follows the template of its kind section by section. Statements carry statement tags and cite evidence inline. A baseline run's delta report states `No previous run.` and lists everything as `new`.

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; links are quoted wikilinks.
- `validate-references.py`: every wikilink resolves; the ID is unique across the KB.
- `validate-frontmatter.py`: `id` equals `<run>-<report_kind>` from `run` and `report_kind` (`FM_ID_MISMATCH`).
- `validate-research.py --run`: the reports required for the run's mode and depth exist (`RUN_REPORT_MISSING`; table `required_reports` in [`registry.json`](registry.json): baseline and deep all ten, incremental standard all but `backlog`, incremental light `executive-summary`, `delta-report`, `quality-report`, focused `research-report`, `delta-report`, `quality-report`; `backlog` too when the run created or changed backlog candidates); with `execution: sequential-disclosed` the quality report contains the phrase `sequential-disclosed` (`RUN_SEQUENTIAL_UNDISCLOSED`); once the run is completed, a change to a report fails on later runs (`RUN_IMMUTABLE`).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `run` equals the run folder.
- The backlog report marks every item as a proposal requiring product-owner review.
- `sequential-disclosed` execution is stated in the quality report and the executive summary.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: RUN-20261211-01-delta-report
type: report
title: Tallyboard delta report 2026-12-11
status: final
report_kind: delta-report
run: "[[RUN-20261211-01]]"
created: 2026-12-11
tags: []
---
```
