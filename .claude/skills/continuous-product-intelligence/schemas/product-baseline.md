# Schema: Product baseline (type `product-baseline`)

A dated record of what the own product is at the moment of a run: repository, branch, commit, release, the pull requests considered, and the release status of every known capability with its basis. It is the foundation of every gap analysis in that run (SOP step 4) and the reference that keeps released functionality apart from planned, proposed or hypothetical functionality. One baseline per run; once `final` and the run is completed it is immutable ([knowledge-management.md §11](../references/knowledge-management.md#11-snapshots-and-immutability)). It is not a living entity: it has no `delta`, `confidence` or `## History`.

- **ID format:** `PB-YYYYMMDD-NN` (regex `^PB-\d{8}-\d{2}$`). Example: `PB-20261211-01`.
- **Folder:** `baselines/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `product-baseline`.
- **Template:** [`../templates/product-baseline.md`](../templates/product-baseline.md).

## Fields

Rows mirror [`registry.json`](registry.json) exactly; field types are defined in [README.md](README.md#field-types).

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | Baseline ID; date and sequence equal those of its run. |
| type | string | yes | Always `product-baseline`. |
| title | string | yes | Human-readable name, e.g. `Tallyboard baseline 2026-12-11`. |
| status | status | yes | `draft` while step 4 and 5 run, `final` afterwards. |
| run | link | yes | Run that created the baseline. |
| inspected_on | date | yes | Date the repository and documents were inspected. |
| repository | string | yes | Repository URL or local path inspected; `unknown` when no repository is accessible. |
| branch | string | yes | Branch inspected, normally the release or default branch. |
| commit | string | yes | Full or short commit hash inspected; `unknown` without repository access. |
| release | string | yes | Latest published release tag or version at `inspected_on`; `none` when there is no release (the reason in `## Repository`; also under `default-branch`), `unknown` when it cannot be determined. |
| previous_baseline | link-or-none | yes | Baseline of the previous completed run, or `none` for the first. |
| prs_considered | string-list | yes | Pull requests read for release status, as `#123 <title>` or URL; `[]` when none. |
| sources_inspected | string-list | yes | Documents and locations read (README, roadmap, changelog, docs paths, issue tracker URL). |
| sources_unavailable | string-list | yes | Configured sources that could not be read, each with a short reason. |
| release_basis | enum:release_basis | no | What `release` and the `released` rows are measured against: `tagged-release` (the latest tag or published release), `release-branch` (the configured release branch), `default-branch` (users get the product from the default branch, e.g. an MVP deployed on every merge; `release` is then `none`). Omitted means `tagged-release`. |
| tags | string-list | no | Free tags. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `draft` | Being written in SOP steps 4 and 5. | `final` |
| `final` | Complete; every known capability has a release status and basis. Immutable once the run is completed. | none (corrections go into the next run's baseline) |

## Enums

- `release_basis`:
  - `tagged-release`: the latest tag or published release
  - `release-branch`: the head of the configured `repository.release_branch`
  - `default-branch`: the head of the default branch, for products users get from it without releases (`release: none`)
- `release_status`: `released`, `implemented-unreleased`, `in-development`, `proposed-in-pr`, `planned`, `hypothetical`, `missing`, `unverified`. Definitions: [capability-taxonomy.md](../references/capability-taxonomy.md) (release statuses).

`release_status` values used in the `## Capability status` table (canonical definitions in [capability-taxonomy.md](../references/capability-taxonomy.md)):

| Value | Use when the basis shows | Never infer it from |
|---|---|---|
| `released` | The capability ships in a published release (tag, changelog, store listing, deployed docs of the released version). | Roadmap, README of the default branch alone, open PR |
| `implemented-unreleased` | Merged into the default or release branch after the latest release. | An open PR |
| `in-development` | Work on a branch or draft PR, or an issue marked in progress with linked code. | A roadmap entry |
| `proposed-in-pr` | An open, non-draft PR implements it; not merged. | Discussion without code |
| `planned` | Listed in a roadmap, milestone or backlog; no code. | A user request |
| `hypothetical` | Mentioned only as an idea, vision statement or research hypothesis. | - |
| `missing` | Inspected sources show it is not present and not planned. | Absence of evidence: when sources are insufficient use `unverified` |
| `unverified` | The sources do not allow a decision. | - |

## Relationships

- `run` → the research-run manifest; the manifest's `baseline` points back to this note.
- `previous_baseline` → the baseline of the previous completed run; SOP step 5 compares the two `## Capability status` tables.
- `## Capability status` rows link to capability notes (`[[CAP-NNNN]]`); each capability's `product_release_status` must equal the value in the final baseline of the run that last set it.

## Body

Sections, their order and example lines: [`../templates/product-baseline.md`](../templates/product-baseline.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags and inline evidence links; run-bound notes have no `## History`): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

Body table `## Capability status`: columns, enum column and link column are fixed by `body_tables` in [`registry.json`](registry.json) and checked by the validators (`TABLE_*`). One row per known capability:

| Column | Content |
|---|---|
| Capability | Wikilink `[[CAP-NNNN]]` (link column). |
| Release status | One `release_status` value (enum column); basis rules in [research-sop.md step 4](../references/research-sop.md#step-4-product-baseline). |
| Basis | What shows it: release tag, commit, PR number, doc path. Never empty. |
| Evidence | `[[EV-NNNN]]` links, or `-` when the basis is the inspected repository itself. |

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; links are quoted wikilinks.
- `validate-references.py`: every wikilink resolves; the ID is unique across the KB.
- `validate-frontmatter.py`: the `## Capability status` table has exactly the registry columns; `Release status` cells hold a `release_status` value; `Capability` cells are wikilinks.
- `validate-research.py --run`: each capability the run touched (`last_run` = the run) has a row here and the same `product_release_status` (`RUN_RELEASE_STATUS`); a resolved gap's `resolved_by` names a baseline in whose table its capabilities are `released` (`RES_RESOLVED_NOT_RELEASED`); once the run is completed this note's hash is in the run snapshot's `## Files` table and a later change fails (`RUN_IMMUTABLE`).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `final` requires `inspected_on`, `branch` and `commit` filled (or `unknown` with the reason in `sources_unavailable`) and one row per active capability (QG-01 baseline current and traceable).
- Roadmap items, documentation claims and open PRs never produce `released` (QG-06 released vs planned distinguished).
- `missing` requires an inspected source that would show the capability; otherwise use `unverified`.
- `previous_baseline` is `none` only when the KB has no earlier completed run.
- A final baseline of a completed run is never edited.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: PB-20261211-01
type: product-baseline
title: Tallyboard baseline 2026-12-11
status: final
run: "[[RUN-20261211-01]]"
inspected_on: 2026-12-11
repository: https://example.com/tallyboard/tallyboard.git
branch: main
commit: 4f2a9c1e7b3d
release: v2.4.0
previous_baseline: "[[PB-20261113-01]]"
prs_considered:
  - "#412 Recurring tasks"
  - "#419 CSV export for boards"
sources_inspected:
  - README.md
  - docs/roadmap.md
  - CHANGELOG.md
  - https://example.com/tallyboard/docs
sources_unavailable:
  - "analytics dashboard: no access granted"
tags: []
---
```
