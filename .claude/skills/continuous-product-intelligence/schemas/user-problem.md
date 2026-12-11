# Schema: User problem (type `user-problem`)

One note per observed user problem or unmet need, written as a problem and a job to be done, never as a solution. Feature requests that express the problem, gaps it reveals and opportunities it feeds are separate notes linked from here (problem before solution). Repeats of one original statement count once (`independent_sources`).

- **ID format:** `UP-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `UP-0004`.
- **Folder:** `user-problems/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `user-problem`.
- **Template:** [`../templates/user-problem.md`](../templates/user-problem.md).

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
| segments | link-list | yes | Segments or personas that have the problem. |
| jtbd | string | yes | Job to be done in one line: `When <situation>, I want to <motivation>, so I can <outcome>.` |
| severity | enum:severity | yes | Severity for the affected segment. |
| frequency | enum:frequency | yes | How often the problem occurs or is reported. |
| independent_sources | int | yes | Number of independent original statements, counted by distinct `origin_key` of the evidence. |
| evidence | link-list | yes | Evidence notes reporting or showing the problem. |
| category | string | no | Free category used by the needs inventory to group problems, e.g. `planning`, `collaboration`; reuse existing values. |
| feature_requests | link-list | no | Requests that express this problem. |
| gaps | link-list | no | Gaps this problem reveals. |
| opportunities | link-list | no | Opportunities this problem feeds. |
| contradicting_evidence | link-list | no | Evidence that contradicts or limits the problem. |
| related | link-list | no | Other notes worth navigating to. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `candidate` | Recorded from too few independent sources to confirm. | `confirmed`, `monitoring`, `outdated`, `superseded`, `no-longer-relevant` |
| `confirmed` | Backed by at least `quality.min_independent_sources_for_confirmed` (default 2) independent sources, with no unresolved contradiction ([user-research-methodology.md](../references/user-research-methodology.md#counting-independent-sources)). | `monitoring`, `addressed`, `outdated`, `superseded`, `no-longer-relevant` |
| `monitoring` | Real but low impact or waiting for more evidence; checked each run. | `confirmed`, `addressed`, `outdated`, `superseded`, `no-longer-relevant` |
| `addressed` | Dormant: a released capability solves it; evidence of the release required. | `confirmed` with `delta: reopened` |
| `outdated` | Terminal: the evidence is too old or the context changed. | `candidate` or `confirmed` with `delta: reopened` |
| `superseded` | Terminal: merged into another problem; `superseded_by` names it. | none |
| `no-longer-relevant` | Terminal: the segment or strategy no longer makes it relevant. | `confirmed` with `delta: reopened` |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `severity`: `critical`, `high`, `medium`, `low`, `unknown`. Anchors: [gap-analysis-methodology.md §5](../references/gap-analysis-methodology.md#5-severity) (consequence per occurrence).
- `frequency`: `isolated`, `occasional`, `recurring`, `pervasive`, `unknown`. Anchors: [user-research-methodology.md](../references/user-research-methodology.md#frequency-classes) (frequency classes).

## Relationships

- `feature_requests` ↔ feature-request `problems`.
- `gaps` ↔ gap `problems`.
- `opportunities` ↔ opportunity `problems`.
- `segments` → segment notes (one direction).
- `evidence` and `contradicting_evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).
- Backlog candidates and recommendations link here through `problems` and `addresses`.

## Body

Sections, their order and example lines: [`../templates/user-problem.md`](../templates/user-problem.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- The title and problem statement describe a problem, not a feature (QG-07).
- `independent_sources` equals the number of distinct `origin_key` values among `evidence`; it never counts reposts (QG-08).
- `candidate` → `confirmed` requires `independent_sources` ≥ `quality.min_independent_sources_for_confirmed` (default 2) and no unresolved contradiction.
- `addressed` requires a capability with `product_release_status: released` in `related` or the body.
- `status: superseded` requires `superseded_by`.
- Contradicting evidence is listed, not dropped (QG-10).

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: UP-0004
type: user-problem
title: Repeating chores must be re-created by hand every week
status: confirmed
first_observed: 2026-09-14
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: strengthened
confidence: medium
aliases:
  - Repeating chores must be re-created by hand every week
tags:
  - planning
segments:
  - "[[SEG-0001]]"
jtbd: "When I plan the team week, I want routine tasks to appear on their own, so I can spend planning time on new work."
severity: medium
frequency: recurring
independent_sources: 4
evidence:
  - "[[EV-0031]]"
  - "[[EV-0101]]"
  - "[[EV-0107]]"
  - "[[EV-0112]]"
category: planning
feature_requests:
  - "[[FR-0009]]"
gaps:
  - "[[GAP-0004]]"
opportunities:
  - "[[OPP-0002]]"
contradicting_evidence: []
related: []
---
```
