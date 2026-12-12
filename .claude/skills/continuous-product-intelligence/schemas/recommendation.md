# Schema: Recommendation (type `recommendation`)

One note per significant recommendation of the research lead to the product owner: what to do about one or more gaps, opportunities or problems. A recommendation is a proposal; it answers the nine decision questions and stays `proposed` until a recorded human decision changes it. Concrete backlog proposals derived from it are separate backlog-candidate notes.

- **ID format:** `REC-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `REC-0003`.
- **Folder:** `recommendations/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `recommendation`.
- **Template:** [`../templates/recommendation.md`](../templates/recommendation.md).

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
| priority_class | enum:priority_class | yes | Priority class, inherited from the highest addressed gap or opportunity unless the rationale says otherwise. |
| addresses | link-list | yes | Gaps, opportunities, problems or requests the recommendation addresses. |
| evidence | link-list | yes | Evidence supporting the recommendation. |
| backlog_candidates | link-list | no | Backlog candidates derived from it. |
| decision | link | no | Decision note recording the product owner's decision. |
| related | link-list | no | Other notes worth navigating to. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `proposed` | Made by the lead; awaiting product-owner review. | `accepted`, `rejected`, `deferred` (human-only), `superseded` |
| `accepted` | **Human-only.** Product owner accepted it; `decision` set. | `implemented` (human-only), `superseded` |
| `rejected` | **Human-only.** Terminal: product owner rejected it; `decision` set. | `proposed` with `delta: reopened` on new evidence |
| `deferred` | **Human-only.** Dormant: postponed; `decision` set. | `proposed`, `accepted`, `rejected` |
| `implemented` | **Human-only.** Terminal: a recorded decision confirms it was implemented; the release is the basis in the baseline. | none |
| `superseded` | Terminal: replaced; `superseded_by` set. | none |

- Human-only statuses follow [knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses): they are set only from a recorded `DEC` note.

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `priority_class`: `critical-gap`, `high-priority`, `competitive-necessity`, `strategic-differentiator`, `needs-validation`, `monitor`, `low-priority`, `deferred`, `rejected`, `unassessed`. Definitions: [prioritization-framework.md](../references/prioritization-framework.md) (priority classes).

## Relationships

- `backlog_candidates` ↔ backlog-candidate `recommendation`.
- `decision` ↔ decision `recommendations`.
- `addresses` → gap, opportunity, user-problem or feature-request notes (one direction).
- `evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).

## Body

Sections, their order and example lines: [`../templates/recommendation.md`](../templates/recommendation.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

The nine question sections are the decision-support questions of [opportunity-management.md §9](../references/opportunity-management.md#9-the-nine-decision-support-questions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.
- `validate-research.py`: PO-review rules: `accepted`, `rejected`, `deferred` and `implemented`, and the priority classes `deferred` and `rejected` (registry `status_classes`), require a `DEC` note with `status: decided` linked in `decision` or listing the recommendation in its `recommendations` or `related` (`RES_NO_DECISION`).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- All nine sections are answered; `[unknown]` is an allowed answer, an empty section is not.
- `addresses` and `evidence` are never empty (QG-03, QG-12).
- A recommendation never approves roadmap changes or orders implementation; wording is a proposal.
- `status: superseded` requires `superseded_by`.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: REC-0003
type: recommendation
title: Validate recurring tasks with team leads before building
status: proposed
first_observed: 2026-12-11
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: new
confidence: medium
aliases:
  - Validate recurring tasks with team leads before building
tags: []
priority_class: competitive-necessity
addresses:
  - "[[GAP-0004]]"
  - "[[OPP-0002]]"
evidence:
  - "[[EV-0031]]"
  - "[[EV-0101]]"
backlog_candidates:
  - "[[BLC-0005]]"
related: []
---
```
