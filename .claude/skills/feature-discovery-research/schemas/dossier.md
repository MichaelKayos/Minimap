# Schema: dossier

Frontmatter of `dossier.md`, the living research state of one item, and of its frozen copies `iterations/ITER-NN/dossier-ITER-NN.md`. Role and lifecycle: [`../references/research-record.md`](../references/research-record.md#5-dossier). Body sections: [`../templates/dossier.md`](../templates/dossier.md).

Location in the item folder: `dossier.md`. Field types and the flat frontmatter subset: [`README.md`](README.md). Machine-readable source: [`registry.json`](registry.json).

ID rule: `id` is `<item-slug>-dossier`; frozen copies keep it.

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | Stable identifier: `<item-slug>-dossier`; frozen copies keep it. |
| type | string | yes | The literal type name of this file. |
| title | string | yes | Human-readable title. |
| status | status | yes | Lifecycle state, one value of the status list below. |
| item_ref | string | yes | Reference of the researched epic or feature as its adapter reads it: a tracker key such as `TB-142` or `"example-org/tallyboard#142"` (double-quoted because of `#`), or for `markdown-file` the repo-relative path of the item file, such as `backlog/epics/tb-142-offline-mode.md`. |
| item_title | string | yes | Current title of the item in the tracker; may change, the item slug does not. |
| tracker | enum:tracker | yes | Tracker kind the item lives in. |
| iteration | string | yes | Iteration the dossier reflects, ITER-NN. |
| mode | enum:mode | yes | Mode of that iteration. |
| researched_on | date | yes | Date the iteration's research was last updated. |
| product | string | yes | Product name from the configuration. |
| repository_commit | string | yes | Commit of the product repository inspected, or unknown. |
| recommendation | enum:recommendation | yes | Current recommendation; pending only while the iteration runs, never in a completed iteration or a frozen copy. |
| confidence | enum:confidence | yes | Confidence in the recommendation, anchored in references/evidence-policy.md; unknown only together with recommendation pending. |
| writeback | enum:writeback | yes | State of the write-back into the epic, see references/writeback-policy.md. |
| requires_po_review | bool | yes | true: the dossier is input for the product owner, not a decision. |
| writeback_ref | string | no | Where the write-back went (comment URL, file path, issue ref); required when writeback is done. |
| previous_iteration | string | no | Previous completed iteration ITER-NN, or none. |
| tags | string-list | no | Free keywords for search. |

## Status lifecycle

- `draft`: while an iteration runs (set in step 2, kept until step 15).
- `in-review`: set in step 16 when the iteration closes; the frozen copy keeps it. The product owner reviews the dossier.
- `final`: the product owner took note of the recommendation (set by the product owner or on their instruction); a follow-up iteration sets the living dossier back to `draft`.
- `superseded`: the item left the backlog as researched: withdrawn, or merged into or replaced by another item (named in `## Changes since previous iteration`). Set on the living dossier only; frozen copies are never changed.

## Validation

Checked by `python scripts/validate-dossier.py <item-folder>`; codes in brackets, all listed in [`README.md`](README.md#validation-codes). Frozen copies `dossier-ITER-NN.md` get every check below (WARNs stay WARNs) except the search for the iteration folder; their `iteration` must equal their folder (`ID_MISMATCH`). Only frozen copies have their links resolved: a relative Markdown link that does not resolve from the iteration folder is a WARN (`FROZEN_LINK`).

- Flat frontmatter subset, required keys, enums and dates (`FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`; an unknown key is a WARN `FM_UNKNOWN_KEY`); an unreadable file is `FILE_READ`, a missing `dossier.md` is `FILE_MISSING`.
- `iteration` and `previous_iteration` are `ITER-NN` (`previous_iteration` may be `none`); `iteration` has a folder under `iterations/` (WARN `REF_UNKNOWN`).
- `writeback: done` requires a `writeback_ref` that is neither empty nor `unknown` (`WRITEBACK_REF`); a `writeback_ref` with any other value is a WARN (`WRITEBACK_REF`).
- `confidence: unknown` goes only with `recommendation: pending` and the reverse; `pending` is an error in the dossier of a `completed` or `completed-with-limitations` iteration and in every frozen `dossier-ITER-NN.md`; `mode: quick` never has `recommendation: go` (`RECOMMENDATION`).
- A negative result cited as `(search log: ITER-NN/staging/<agent_key>.md)` is not an E-ID; its staging file should exist (WARN `REF_UNKNOWN`).
- F-nnn under `## Findings` and A-nn under `## Assumptions` are unique where they are defined: as the first token of a list item, table row or heading (`ID_DUPLICATE`, `ID_FORMAT`).
- Every `E-nnn` outside fenced code blocks and HTML comments resolves to a register block (`CITE_UNRESOLVED`).
- No provisional ID such as `PROBLEM-F01`, `problem-f1` or `PRODUCT-FIT-E002`, also not inside HTML comments; fenced blocks (the item as written) are skipped (`PROVISIONAL_LEAK`).
- Every `##` section of the template is present (WARN `DOSSIER_SECTION`); in mode `quick`, `## Story proposals` may be left out.
- A code fence or HTML comment open at the end of the file is an error (`FENCE_UNCLOSED`); a fence closes only with a line of the same character, at least as many.

## Example

```yaml
---
id: tb-142-offline-mode-dossier
type: dossier
title: "Research dossier: Offline mode for boards"
status: in-review
item_ref: "example-org/tallyboard#142"
item_title: Offline mode for boards
tracker: github-issue
iteration: ITER-01
mode: standard
researched_on: 2026-03-12
product: Tallyboard
repository_commit: 4f2a9c1
recommendation: reshape
confidence: medium
writeback: done
requires_po_review: true
writeback_ref: "https://example.com/tallyboard/issues/142#comment-1"
previous_iteration: none
tags:
  - offline
  - sync
---
```
