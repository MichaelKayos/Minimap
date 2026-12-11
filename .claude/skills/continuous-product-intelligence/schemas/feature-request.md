# Schema: Feature request (type `feature-request`)

One note per distinct, explicitly requested solution ("add recurring tasks"), deduplicated across channels. It records how often and where it was requested and links to the user problems behind it; the request itself is a solution proposal and is judged through those problems and strategic fit, not by count alone.

- **ID format:** `FR-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `FR-0009`.
- **Folder:** `feature-requests/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `feature-request`.
- **Template:** [`../templates/feature-request.md`](../templates/feature-request.md).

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
| problems | link-list | yes | User problems the request expresses; `[]` only while the problem is still unknown (then confidence `low` or `unknown`). |
| request_count | int | yes | Number of independent requests, counted by distinct `origin_key`. |
| channels | string-list | yes | Channels the requests came from, e.g. `issue-tracker`, `community-forum`, `support`. |
| strategic_fit | enum:alignment | yes | Fit with vision, target segments and business model. |
| evidence | link-list | yes | Evidence notes holding the requests. |
| category | string | no | Free category used by the needs inventory to group requests; same values as on user problems. |
| competitors_offering | link-list | no | Competitors that offer the requested solution (with evidence in their capability rows). |
| duplicate_of | link | no | Request this one duplicates; set with `status: superseded`. |
| decision | link | no | Decision note (`status: decided`) behind a human-only status (`declined`); the alternative is a decided DEC note listing this request in `related`. |
| related | link-list | no | Other notes worth navigating to. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `open` | Requested; not addressed or decided. | `monitoring`, `addressed`, `declined`, `superseded`, `outdated` |
| `monitoring` | Low count or weak fit; recounted each run. | `open`, `addressed`, `declined`, `superseded`, `outdated` |
| `addressed` | Dormant: a released capability fulfils the request or its problem. | `open` with `delta: reopened` |
| `declined` | **Human-only.** Terminal: the product owner decided not to pursue it; a `DEC` note records it. | `open` with `delta: reopened` |
| `superseded` | Terminal: duplicate or merged; `duplicate_of` or `superseded_by` set. | none |
| `outdated` | Terminal: no longer requested within the window and context changed. | `open` with `delta: reopened` |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `alignment`:
  - `strong`: directly serves the stated vision and target segments
  - `partial`: serves the strategy for some segments or with conditions
  - `weak`: loosely related to the strategy
  - `misaligned`: contradicts the vision, positioning or business model
  - `unknown`: strategy documents do not decide it

## Relationships

- `problems` ↔ user-problem `feature_requests`.
- `competitors_offering` → competitor notes (one direction).
- `duplicate_of` → the surviving request; the survivor's `request_count` includes the duplicate's independent sources.
- `evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).

## Body

Sections, their order and example lines: [`../templates/feature-request.md`](../templates/feature-request.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.
- `validate-research.py`: `declined` requires a `DEC` note with `status: decided` linked in `decision` or listing the note in its `related` (`RES_NO_DECISION`).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- A high `request_count` with `strategic_fit: weak` or `misaligned` is reported as such, not promoted by count (QG-12).
- `request_count` never counts the same original statement twice (QG-08).
- `declined` is human-only: set only from a `DEC` note with `status: decided`, cited in the `## History` line.
- `status: superseded` requires `duplicate_of` or `superseded_by`.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: FR-0009
type: feature-request
title: Add recurring tasks
status: open
first_observed: 2026-09-14
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: strengthened
confidence: high
aliases:
  - Add recurring tasks
  - Repeat tasks automatically
tags: []
problems:
  - "[[UP-0004]]"
request_count: 6
channels:
  - issue-tracker
  - community-forum
strategic_fit: strong
evidence:
  - "[[EV-0031]]"
  - "[[EV-0101]]"
category: planning
competitors_offering:
  - "[[CMP-0003]]"
related: []
---
```
