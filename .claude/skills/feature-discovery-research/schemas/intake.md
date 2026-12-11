# Schema: intake

Frontmatter of `iterations/ITER-NN/intake.md`, the snapshot of the item as read in step 2. Adapters: [`../references/tracker-adapters.md`](../references/tracker-adapters.md). Body: [`../templates/intake.md`](../templates/intake.md).

Location in the item folder: `iterations/<ITER>/`. Field types and the flat frontmatter subset: [`README.md`](README.md). Machine-readable source: [`registry.json`](registry.json).

ID rule: `id` matches `^INTAKE-ITER-\d{2}$`.

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | INTAKE-ITER-NN of the iteration folder. |
| type | string | yes | The literal type name of this file. |
| title | string | yes | Human-readable title. |
| status | status | yes | Lifecycle state, one value of the status list below. |
| item_ref | string | yes | Reference of the item as read: a tracker key such as `TB-142` or `"example-org/tallyboard#142"` (double-quoted because of `#`), or for `markdown-file` the repo-relative path of the item file, such as `backlog/epics/tb-142-offline-mode.md`; equal to the dossier's. |
| tracker | enum:tracker | yes | Tracker kind the item was read from. |
| read_on | date | yes | Date the item was read. |
| item_version | string | yes | Version, revision, update timestamp or commit of the item as read, or unknown. |
| tags | string-list | no | Free keywords for search. |

## Status lifecycle

- `final`: written once in step 2 and never edited; a follow-up iteration writes its own intake.

## Validation

Checked by `python scripts/validate-dossier.py <item-folder>`; codes in brackets.

- Flat frontmatter subset, required keys, enums, dates (`FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`; an unknown key is a WARN `FM_UNKNOWN_KEY`); an unreadable file is `FILE_READ`.
- `id` is `INTAKE-` plus the folder's iteration (`ID_FORMAT`, `ID_MISMATCH`).
- The item text sits in a fenced block, so IDs in it are not read as citations or provisional IDs. The fence is longer than any run of backticks or tildes in the item text, so the text cannot close it early; a fence still open at the end of the file is an error (`FENCE_UNCLOSED`).

## Example

```yaml
---
id: INTAKE-ITER-01
type: intake
title: "Intake: Offline mode for boards"
status: final
item_ref: "example-org/tallyboard#142"
tracker: github-issue
read_on: 2026-03-10
item_version: "updated 2026-03-08T14:02:11Z"
tags: []
---
```
