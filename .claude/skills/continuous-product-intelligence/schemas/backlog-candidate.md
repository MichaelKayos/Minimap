# Schema: Backlog candidate (type `backlog-candidate`)

One note per proposed backlog item derived from a recommendation: problem statement, user story or job, desired outcome, proposed scope, initial acceptance criteria, risks and success metrics, linked to the research IDs behind it. It is always a proposal requiring product-owner review; the skill never creates items in an external tracker. `exported` only records that a human created the external item.

- **ID format:** `BLC-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `BLC-0005`.
- **Folder:** `backlog-candidates/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `backlog-candidate`.
- **Template:** [`../templates/proposed-backlog-item.md`](../templates/proposed-backlog-item.md).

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
| candidate_kind | enum:candidate_kind | yes | `discovery` (spike, interview round, prototype test, experiment that reduces uncertainty) or `delivery` (build work). A `delivery` candidate needs a recommendation whose `priority_class` is neither `needs-validation` nor `unassessed` and its own `confidence` `medium` or `high`; below that bar only `discovery` candidates are proposed. |
| recommendation | link | yes | Recommendation the candidate derives from. |
| problems | link-list | yes | User problems it addresses; never empty. |
| evidence | link-list | yes | Evidence behind the candidate; never empty. |
| requires_po_review | bool | yes | Always `true`: marks the note as a proposal requiring product-owner review. |
| gaps | link-list | no | Gaps it addresses. |
| opportunities | link-list | no | Opportunities it serves. |
| decision | link | no | Decision note (`status: decided`) recording the product owner's decision on this candidate; required for `po-accepted`, `po-rejected` and `exported` unless the decision note itself lists the candidate in `backlog_candidates` or `related` (a decision on the recommendation alone does not count). |
| external_ref | string | no | ID or URL of the item a human created in the product's tracker; set with `status: exported`. |
| related | link-list | no | Other notes worth navigating to. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `proposal` | Proposed by the lead; awaiting product-owner review. | `po-accepted`, `po-rejected` (human-only), `superseded` |
| `po-accepted` | **Human-only.** Product owner accepted it. | `exported` (human-only), `superseded` |
| `po-rejected` | **Human-only.** Terminal: product owner rejected it. | `proposal` with `delta: reopened` on new evidence |
| `exported` | **Human-only.** Terminal: a human created the external item; `external_ref` set. | none |
| `superseded` | Terminal: replaced; `superseded_by` set. | none |

- Human-only statuses follow [knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses): they are set only from a recorded `DEC` note with `status: decided`, linked in `decision`.

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `candidate_kind`:
  - `discovery`: work that tests an assumption or reduces uncertainty (spike, interviews, prototype test, experiment); allowed below the validation bar
  - `delivery`: build work; requires a validated recommendation (priority class other than `needs-validation`, `unassessed`) and confidence `medium` or `high`

## Relationships

- `recommendation` ↔ recommendation `backlog_candidates`.
- `decision` ↔ decision `backlog_candidates`.
- `problems`, `gaps`, `opportunities` → the notes it addresses. This is the one authoritative link between a candidate and a gap or opportunity: the gap and the opportunity do not list their candidates (backlinks show them), and their `backlog_refs` hold only existing items of the product's own backlog ([gap-analysis-methodology.md §9](../references/gap-analysis-methodology.md#9-gaps-and-backlog-references)).
- `evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).

## Body

Sections, their order and example lines: [`../templates/proposed-backlog-item.md`](../templates/proposed-backlog-item.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

The banner line under the heading, `Proposal — requires product-owner review. Not an approved requirement.`, stays in every status and version.

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.
- `validate-research.py`: PO-review rules: `requires_po_review` is `true` (`RES_PO_REVIEW`); `evidence` is non-empty (`RES_NO_EVIDENCE`, QG-16); `po-accepted`, `po-rejected` and `exported` (registry `status_classes` human_only) require a `DEC` note with `status: decided` that is linked in `decision` or lists the candidate itself in its `backlog_candidates` or `related` (`RES_NO_DECISION`; a decision on the recommendation alone does not decide the candidate); `exported` requires `external_ref` other than `none` (`RES_EXTERNAL_REF`); a `delivery` candidate whose recommendation has `priority_class` `needs-validation` or `unassessed`, or whose own `confidence` is `low` or `unknown`, fails (`RES_DELIVERY_UNVALIDATED`).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `requires_po_review: true` always, in every status.
- The skill never sets `po-accepted`, `po-rejected` or `exported` on its own and never creates external tickets.
- Acceptance criteria are initial proposals, not requirements.
- `status: superseded` requires `superseded_by`.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: BLC-0005
type: backlog-candidate
title: Recurring tasks, weekly and monthly schedules
status: proposal
first_observed: 2026-12-11
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: new
confidence: medium
aliases:
  - Recurring tasks, weekly and monthly schedules
tags: []
candidate_kind: delivery
recommendation: "[[REC-0003]]"
problems:
  - "[[UP-0004]]"
evidence:
  - "[[EV-0031]]"
  - "[[EV-0101]]"
requires_po_review: true
gaps:
  - "[[GAP-0004]]"
opportunities:
  - "[[OPP-0002]]"
related: []
---
```
