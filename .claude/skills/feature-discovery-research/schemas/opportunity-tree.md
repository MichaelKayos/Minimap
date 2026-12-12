# Schema: opportunity-tree

Frontmatter of `opportunity-tree.md`: outcome, opportunities, solution candidates and experiments of one item. Method: [`../references/discovery-methods.md`](../references/discovery-methods.md). Body: [`../templates/opportunity-tree.md`](../templates/opportunity-tree.md).

Location in the item folder: `opportunity-tree.md`. Field types and the flat frontmatter subset: [`README.md`](README.md). Machine-readable source: [`registry.json`](registry.json).

ID rule: `id` is `<item-slug>-tree`.

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | Stable identifier: `<item-slug>-tree`. |
| type | string | yes | The literal type name of this file. |
| title | string | yes | Human-readable title. |
| status | status | yes | Lifecycle state, one value of the status list below. |
| iteration | string | yes | Iteration that last wrote the file, ITER-NN. |
| outcome | string | yes | The desired outcome at the root of the tree, one line. |
| tags | string-list | no | Free keywords for search. |

## Status lifecycle

- `draft`: while step 11 builds or revises it.
- `current`: the tree of the latest completed iteration.
- `superseded`: the item was replaced or merged; the tree is kept for reference.

## Validation

Checked by `python scripts/validate-dossier.py <item-folder>`; codes in brackets.

- Flat frontmatter subset, required keys, enums (`FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`; an unknown key is a WARN `FM_UNKNOWN_KEY`); an unreadable file is `FILE_READ`, a missing `opportunity-tree.md` is `FILE_MISSING`.
- O-nn defined once, as the first token of a list item or heading (`ID_DUPLICATE`, `ID_FORMAT`).
- Every `E-nnn` resolves to a register block (`CITE_UNRESOLVED`); no provisional ID, also not inside HTML comments (`PROVISIONAL_LEAK`).
- A code fence or HTML comment open at the end of the file is an error (`FENCE_UNCLOSED`); a fence closes only with a line of the same character, at least as many.

## Example

```yaml
---
id: tb-142-offline-mode-tree
type: opportunity-tree
title: "Opportunity tree: Offline mode for boards"
status: current
iteration: ITER-01
outcome: Field teams keep updating their boards without connectivity and lose no changes
tags: []
---
```
