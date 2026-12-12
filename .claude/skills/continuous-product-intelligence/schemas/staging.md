# Schema: Staging file (type `staging`)

The raw output of one research perspective in one run: findings with provisional IDs, evidence candidates, open questions and unavailable sources. A perspective writes only its own staging file; the lead merges it into the living inventories in steps 10 to 12. Format and independence rule: [knowledge-management.md §8 and §9](../references/knowledge-management.md#9-staging-file-format).

- **ID format:** `STG-RUN-YYYYMMDD-NN-<agent_key>` (regex `^STG-RUN-\d{8}-\d{2}-[a-z]+$`). Example: `STG-RUN-20261211-01-voc`.
- **Folder:** `runs/<RUN>/staging/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `staging`.
- **Template:** [`../templates/staging.md`](../templates/staging.md). Stored as `runs/<RUN>/staging/<ID>.md`.

## Fields

Rows mirror [`registry.json`](registry.json) exactly; field types are defined in [README.md](README.md#field-types).

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | `STG-` plus the run ID plus `-` plus the agent key. |
| type | string | yes | Always `staging`. |
| title | string | yes | Perspective name, e.g. `Voice of Customer`. |
| status | status | yes | Staging status. |
| agent | enum:agent_key | yes | Agent key of the perspective; equals the ID suffix. |
| run | link | yes | Run the file belongs to. |
| attempt | int | yes | Attempt number, 1 or 2 (one retry with narrower scope). |
| sources_unavailable | string-list | no | Sources the perspective could not reach, each with a short reason. |
| tags | string-list | no | Free tags. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `draft` | The perspective is writing. | `complete`, `failed` |
| `complete` | All sections written; readable by the review perspective and the lead. | none |
| `failed` | The attempt failed; `failure_reason: <reason>` is the first line of `## Scope covered`. | none (a retry overwrites the file with `attempt: 2`, `status: draft`) |

## Enums

- `agent_key`: `strategy`, `market`, `competitive`, `voc`, `ux`, `capability`, `engineering`, `security`, `business`, `opportunity`, `review`.

`agent_key` briefs: [`../agents/`](../agents/), mapping in [`../SKILL.md`](../SKILL.md#perspectives-per-mode).
Values of `staging_status` (registry enum) equal the status list above.

## Relationships

- `run` → the run manifest; the manifest's `agents_completed` lists `agent` when `status: complete`.
- Findings reference stable IDs in `maps_to` and evidence; the lead replaces provisional IDs with stable IDs in the inventories.

## Body

Sections, their order and the bullet keys of findings and evidence candidates: [knowledge-management.md §9](../references/knowledge-management.md#9-staging-file-format) (owner of the staging format) and [`../templates/staging.md`](../templates/staging.md). §9 also defines the optional trailing sections (`## Follow-up <n>`; for `review` `## Verdicts`, `## Follow-up requests`, `## Contradictions`, `## Bias checklist`, `## Approval`), the `failure_reason: <reason>` first line of `## Scope covered` in a failed attempt, and `evidence: none` on an `[unknown]` finding.

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; links are quoted wikilinks.
- `validate-references.py`: every wikilink resolves; the ID is unique across the KB.
- `validate-frontmatter.py`: `id` equals `STG-<run>-<agent>` from `run` and `agent` (`FM_ID_MISMATCH`).
- `validate-research.py --run`: one staging file per agent in `agents_completed` with `status: complete`.

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- Provisional IDs (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appear only in staging files and in the merge map of the run manifest.
- A perspective does not read another perspective's staging file before its own is `complete`; `review` reads all.
- `attempt` is 1 or 2.
- Every finding has a `kind`, a `statement` starting with a statement tag, evidence references (`evidence: none` only for an `[unknown]` finding) and a `confidence`; every evidence candidate has a `confidence` rating the source's reliability.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: STG-RUN-20261211-01-voc
type: staging
title: Voice of Customer
status: complete
agent: voc
run: "[[RUN-20261211-01]]"
attempt: 1
sources_unavailable:
  - "support inbox: no access granted"
tags: []
---
```
