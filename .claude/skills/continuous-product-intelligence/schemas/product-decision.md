# Schema: Product decision (type `decision`)

One note per recorded human product decision about recommendations or backlog candidates: who decided, when, and where the decision was made (issue, meeting note, message). It is the only basis for the human-only statuses of [knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses). The lead writes the note from the source; it never decides.

- **ID format:** `DEC-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `DEC-0002`.
- **Folder:** `decisions/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `decision`.
- **Template:** [`../templates/product-decision.md`](../templates/product-decision.md).

## Fields

Rows mirror [`registry.json`](registry.json) exactly; field types are defined in [README.md](README.md#field-types).

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | Stable ID, equal to the filename stem. |
| type | string | yes | Entity type name as in the registry, e.g. `gap`. |
| title | string | yes | Short human-readable name; may change, the ID never does. |
| status | status | yes | Lifecycle status from the list under Status lifecycle. |
| first_observed | date | yes | Date the entity was first recorded. Never changes. |
| last_reviewed | date | yes | Date the content was last checked against evidence; drives revalidation under `evidence.freshness_days`. |
| last_run | link | yes | Run that last touched the note, e.g. `"[[RUN-20261211-01]]"`. |
| delta | enum:delta | yes | Delta class assigned by `last_run`; overwritten each run that touches the note. |
| confidence | enum:confidence | yes | Confidence in the note's central claim, anchored in evidence-policy.md. |
| aliases | string-list | no | The current title first, then former titles and alternative names, so search and Obsidian find the note by name although the filename is the ID. |
| tags | string-list | no | Free tags for filtering; carry no validated meaning. |
| superseded_by | link | no | Note that replaces this one (merge or split); set together with a terminal status. |
| decided_by | string | yes | Person or role who decided; `unknown` only while `status: proposed`. |
| decided_on | date-or-unknown | yes | Date of the decision, or `unknown`. |
| decision_source | string | yes | Where the decision is recorded: issue URL, meeting note path, message reference. |
| recommendations | link-list | yes | Recommendations the decision concerns; `[]` when it concerns only backlog candidates. |
| backlog_candidates | link-list | no | Backlog candidates the decision concerns. |
| related | link-list | no | Gaps, opportunities or other notes the decision concerns. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `proposed` | Decision pending; the lead prepared the note from an open question. | `decided` (human-only), `superseded` |
| `decided` | **Human-only.** Decision recorded from its source. | `revisited`, `superseded` |
| `revisited` | The decision is being reconsidered (new evidence or request of the product owner). | `decided` (human-only), `superseded` |
| `superseded` | Terminal: a later decision replaces it; `superseded_by` set. | none |

- `decided` is human-only per [knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses).

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).

## Relationships

- `recommendations` ↔ recommendation `decision`.
- `backlog_candidates` ↔ backlog-candidate `decision`.
- At least one of `recommendations` and `backlog_candidates` is non-empty.

## Body

Sections, their order and example lines: [`../templates/product-decision.md`](../templates/product-decision.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.
- `validate-research.py`: PO-review rules: `decided` requires `decided_by` not `unknown` and a non-empty `decision_source`.

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `decided` requires `decided_by` ≠ `unknown` and a `decision_source` a human can open; the lead never invents either.
- `decided_on` is `unknown` rather than guessed.
- `status: superseded` requires `superseded_by`.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: DEC-0002
type: decision
title: Board templates deferred to next quarter
status: decided
first_observed: 2026-12-11
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: new
confidence: high
aliases:
  - Board templates deferred to next quarter
tags: []
decided_by: Product owner Tallyboard
decided_on: 2026-12-10
decision_source: https://example.com/tallyboard/issues/430
recommendations:
  - "[[REC-0001]]"
backlog_candidates:
  - "[[BLC-0002]]"
related: []
---
```
