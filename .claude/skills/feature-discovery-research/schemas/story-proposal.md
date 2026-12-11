# Schema: story-proposal

Frontmatter of `stories/STORY-nn.md`, one proposed story for product-owner review. Rules: [`../references/scoping-and-stories.md`](../references/scoping-and-stories.md). Body: [`../templates/story-proposal.md`](../templates/story-proposal.md).

Location in the item folder: `stories/`. Field types and the flat frontmatter subset: [`README.md`](README.md). Machine-readable source: [`registry.json`](registry.json).

ID rule: `id` matches `^STORY-\d{2,}$`.

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | STORY-nn, equal to the file name. |
| type | string | yes | The literal type name of this file. |
| title | string | yes | Human-readable title. |
| status | status | yes | Lifecycle state, one value of the status list below. |
| priority | enum:priority | yes | Proposed priority. |
| size | enum:size | yes | Proposed size; unknown without evidence. |
| opportunities | string-list | yes | O-nn IDs from opportunity-tree.md that the story serves. |
| evidence | string-list | yes | E-nnn IDs supporting the story. |
| iteration | string | yes | Iteration that last wrote the file, ITER-NN. |
| requires_po_review | bool | yes | Always true: a story proposal is not an approved requirement. |
| relation | enum:story_relation | no | Relation to the item as written: refines, splits or replaces, see references/scoping-and-stories.md. |
| external_ref | string | no | Tracker reference after export; required when status is exported. |
| depends_on | string-list | no | STORY-nn IDs or external refs the story depends on. |
| tags | string-list | no | Free keywords for search. |

## Status lifecycle

- `proposal`: written in step 12, awaiting product-owner review.
- `po-accepted`: the product owner accepted it for the backlog.
- `po-rejected`: the product owner rejected it; the file stays.
- `exported`: created in the tracker as authorized; `external_ref` names it.
- `superseded`: replaced by another proposal of a later iteration.

## Validation

Checked by `python scripts/validate-dossier.py <item-folder>`; codes in brackets.

- Flat frontmatter subset, required keys, enums (`FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`; an unknown key is a WARN `FM_UNKNOWN_KEY`); an unreadable file is `FILE_READ`; `id` matches `STORY-nn` and the file name (`ID_FORMAT`, `ID_MISMATCH`).
- `requires_po_review: true` (`PO_REVIEW`).
- `status: exported` requires `external_ref` (`EXTERNAL_REF`); `relation` takes `refines`, `splits` or `replaces` (`FM_ENUM`).
- `opportunities` are O-nn (`ID_FORMAT`) defined in the tree (WARN `REF_UNKNOWN`); `evidence` items are E-nnn.
- Every `E-nnn` resolves (`CITE_UNRESOLVED`); no provisional ID, also not inside HTML comments (`PROVISIONAL_LEAK`).
- Story proposals are not required in mode `quick`; the validator never requires any.
- A code fence or HTML comment open at the end of the file is an error (`FENCE_UNCLOSED`); a fence closes only with a line of the same character, at least as many.

## Example

```yaml
---
id: STORY-01
type: story-proposal
title: Read a board while offline
status: proposal
priority: should
size: unknown
opportunities:
  - O-01
evidence:
  - E-003
  - E-007
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on: []
tags: []
---
```
