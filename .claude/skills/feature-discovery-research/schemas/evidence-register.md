# Schema: evidence-register

Frontmatter and evidence block format of `evidence-register.md`, one block per evidence item of one item. Contract: [`../references/research-record.md`](../references/research-record.md#4-statement-tags-and-evidence). Evidence classes and confidence: [`../references/evidence-policy.md`](../references/evidence-policy.md). Layout: [`../templates/evidence-register.md`](../templates/evidence-register.md).

Location in the item folder: `evidence-register.md`. Field types and the flat frontmatter subset: [`README.md`](README.md). Machine-readable source: [`registry.json`](registry.json).

ID rule: `id` is `<item-slug>-evidence`.

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | Stable identifier: `<item-slug>-evidence`. |
| type | string | yes | The literal type name of this file. |
| title | string | yes | Human-readable title. |
| status | status | yes | Lifecycle state, one value of the status list below. |
| iteration | string | yes | Iteration that last wrote the file, ITER-NN. |

## Evidence block fields

Each evidence item is a `### E-nnn` heading followed by one `- key: value` bullet per field, in this order, one line each. Enum values:

- `source_type`: `first-party-docs`, `release-notes`, `source-code`, `pricing-page`, `first-party-feedback`, `independent-review`, `community-discussion`, `issue-tracker`, `research-publication`, `market-analysis`, `social-media`, `interview`, `survey`, `analytics`, `internal-doc`, `product-inspection`
- `evidence_class`: `verified-fact`, `direct-user-statement`, `repeated-signal`, `research-observation`, `inference`, `hypothesis`
- `confidence`: `high`, `medium`, `low`, `unknown`
- `status`: `current`, `stale`, `withdrawn`, `superseded`

| Field | Type | Required | Meaning |
|---|---|---|---|
| title | string | yes | Short title of the source. |
| source_url | string | yes | URL, `repo:<path>@<commit>`, `tracker:<ref>` or `doc:<path-or-id>`; another form is a WARN (`EV_SOURCE`). |
| source_type | enum:source_type | yes | Kind of source. |
| publisher | string | yes | Who published it, or unknown. |
| published | date-or-unknown | yes | Publication date, or unknown. |
| retrieved | date | yes | Date the source was read; not before published. |
| evidence_class | enum:evidence_class | yes | Class per references/evidence-policy.md. |
| origin_key | string | yes | Canonical URL of the original statement; repeats share it and count once. |
| duplicate_of | string | yes | E-nnn of the first block with the same origin, or none. |
| confidence | enum:confidence | yes | Confidence in this item. |
| status | enum:status | yes | current, stale, withdrawn or superseded; IDs are never deleted. |
| iteration | string | yes | Iteration that added the block, ITER-NN. |
| observed | string | yes | Verbatim quote or exact observation, one line. |
| interpretation | string | yes | What it means for the item. |
| limitations | string | yes | What it does not show: bias, age, sample. |

```markdown
### E-003
- title: Forum thread: boards lose edits on the train
- source_url: https://example.com/community/t/4471
- source_type: community-discussion
- publisher: Tallyboard community
- published: 2026-02-20
- retrieved: 2026-03-10
- evidence_class: direct-user-statement
- origin_key: https://example.com/community/t/4471
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Every time the train enters the tunnel my card moves are gone."
- interpretation: One field user loses board edits during short connectivity gaps.
- limitations: Single user, self-reported, no frequency.
```

## Status lifecycle

- `current`: the only status of the register file; withdrawn or stale evidence is marked per block, never by removing it.

## Validation

Checked by `python scripts/validate-dossier.py <item-folder>`; codes in brackets.

- Flat frontmatter subset and required keys (`FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`; an unknown key is a WARN `FM_UNKNOWN_KEY`); an unreadable file is `FILE_READ`, a missing `evidence-register.md` is `FILE_MISSING`.
- Each `### E-nnn` block has every block field with a non-empty value (`EV_FIELD`); unknown block keys are a WARN.
- Block IDs are `E-nnn` and unique (`EV_BLOCK`, `ID_DUPLICATE`).
- `source_type`, `evidence_class`, `confidence`, `status` take registry values (`EV_ENUM`).
- `retrieved` is a date, `published` a date or `unknown`, and `retrieved` is not before `published` (`EV_DATE`).
- `source_url` is a URL, `repo:`, `tracker:` or `doc:` form (WARN `EV_SOURCE`); a block's `iteration` is `ITER-NN` (`ID_FORMAT`).
- `duplicate_of` is `none` or an existing other block (`EV_DUPLICATE_OF`); two blocks with the same `origin_key` and both `duplicate_of: none` are an error (`EV_DUPLICATE_ORIGIN`). http(s) keys are compared normalized: scheme and host lower-cased, default port, fragment and trailing slash dropped, and the tracking parameters `utm_*`, `ref`, `fbclid`, `gclid` removed (other parameters keep their order); `repo:`, `tracker:` and `doc:` keys are compared verbatim. Write the `origin_key` itself in that normalized form.
- No provisional ID, also not inside HTML comments (`PROVISIONAL_LEAK`).
- A code fence or HTML comment open at the end of the file is an error (`FENCE_UNCLOSED`); a fence closes only with a line of the same character, at least as many.

## Example

```yaml
---
id: tb-142-offline-mode-evidence
type: evidence-register
title: "Evidence register: Offline mode for boards"
status: current
iteration: ITER-01
---
```
