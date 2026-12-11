# Schema: staging

Frontmatter of `iterations/ITER-NN/staging/<agent_key>.md`, the raw output of one research perspective. Contract and body order: [`../references/research-record.md`](../references/research-record.md#7-staging-file). Body: [`../templates/staging.md`](../templates/staging.md).

Location in the item folder: `iterations/<ITER>/staging/`. Field types and the flat frontmatter subset: [`README.md`](README.md). Machine-readable source: [`registry.json`](registry.json).

ID rule: `id` matches `^STG-ITER-\d{2}-[a-z-]+$`.

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | STG-ITER-NN-<agent_key>. |
| type | string | yes | The literal type name of this file. |
| title | string | yes | Human-readable title. |
| status | status | yes | Lifecycle state, one value of the status list below. |
| agent | enum:agent_key | yes | Agent key of the perspective, equal to the file name. |
| iteration | string | yes | Iteration ITER-NN, equal to the folder. |
| attempt | int | yes | Dispatch count in this iteration: 1 first, raised by one for a retry and for each follow-up round, see references/research-record.md section 7. |
| tags | string-list | no | Free keywords for search. |

## Status lifecycle

- `draft`: the perspective is still writing.
- `complete`: every section is filled; the research lead may merge it.
- `failed`: the attempt failed; `## Scope covered` starts with `failure_reason: ...`. A retry overwrites the same file with the raised `attempt`.

## Validation

Checked by `python scripts/validate-dossier.py <item-folder>`; codes in brackets.

- Flat frontmatter subset, required keys, enums, `attempt` an integer (`FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`; an unknown key is a WARN `FM_UNKNOWN_KEY`); an unreadable file is `FILE_READ`.
- `id` is `STG-<ITER>-<agent_key>`, `agent` equals the file name and `iteration` the folder (`ID_FORMAT`, `ID_MISMATCH`).
- Provisional IDs are allowed only here; the citation check does not read staging files.
- Against the manifest (`STAGING_MISSING`, `STAGING_STATUS`, see [`iteration.md`](iteration.md#validation)): `complete` for every agent in `agents_completed`, `failed` for every agent in `agents_failed`, and in a closed iteration no `failed` file whose agent is missing from `agents_failed`.
- A code fence or HTML comment open at the end of the file is an error (`FENCE_UNCLOSED`); a fence closes only with a line of the same character, at least as many.

## Example

```yaml
---
id: STG-ITER-01-problem
type: staging
title: "Staging ITER-01: problem"
status: complete
agent: problem
iteration: ITER-01
attempt: 1
---
```
