# Schema: Segment or persona (type `segment`)

One note per user segment or persona the research distinguishes. Segments are evidence-backed groups (role, company size, workflow); personas are archetypes derived from them. Problems, gaps, opportunities and competitors link to segments so findings can be filtered by audience.

- **ID format:** `SEG-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `SEG-0001`.
- **Folder:** `segments/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `segment`.
- **Template:** [`../templates/segment.md`](../templates/segment.md).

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
| segment_kind | enum:segment_kind | yes | Segment (group) or persona (archetype). |
| evidence | link-list | yes | Evidence that the segment exists and has the described jobs; `[]` only with `status: hypothesized`. |
| related | link-list | no | Parent segment of a persona, and other related notes. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `hypothesized` | Assumed from configuration or strategy documents; not validated. | `validated`, `retired` |
| `validated` | Evidence shows the segment and its jobs. | `retired` |
| `retired` | Dormant: no longer targeted or merged; `superseded_by` when merged. | `hypothesized` with `delta: reopened` |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `segment_kind`:
  - `segment`
  - `persona`

## Relationships

- Incoming only: user-problem, gap, opportunity and competitor notes list segments in `segments`; segments keep no reverse list (use backlinks).
- A persona links its segment in `related`.
- `evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).

## Body

Sections, their order and example lines: [`../templates/segment.md`](../templates/segment.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `validated` requires at least one evidence note.
- Segment sizes are never invented; unknown size stays `[unknown]` (QG-15).

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: SEG-0001
type: segment
title: Team leads of small agencies
status: validated
first_observed: 2026-09-14
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: unchanged
confidence: medium
aliases:
  - Team leads of small agencies
tags: []
segment_kind: segment
evidence:
  - "[[EV-0031]]"
related: []
---
```
