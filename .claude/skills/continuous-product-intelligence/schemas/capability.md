# Schema: Capability (type `capability`)

One note per capability of the normalized, domain-specific capability model (for example "recurring tasks" or "board export"). It holds the class of the capability in the market, the own product's state and release status, and, in the `## Competitor states` table, the state of every assessed competitor with evidence and date. All capability notes together form the competitive capability matrix. Classes, states and how to build the taxonomy are owned by [capability-taxonomy.md](../references/capability-taxonomy.md).

- **ID format:** `CAP-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `CAP-0007`.
- **Folder:** `capabilities/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `capability`.
- **Template:** [`../templates/capability.md`](../templates/capability.md).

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
| domain | string | yes | Capability domain or group of the taxonomy, e.g. `planning`, `collaboration`, `integrations`. |
| class | enum:capability_class | yes | Market class of the capability. |
| product_state | enum:capability_state | yes | State of the own product in matrix vocabulary; must be consistent with `product_release_status`. |
| product_release_status | enum:release_status | yes | Release status of the own product from the run's baseline. |
| evidence | link-list | yes | Evidence for the class and the own product's state. |
| parent | link | no | Parent capability in the taxonomy. |
| depends_on | link-list | no | Capabilities this one requires. |
| gaps | link-list | no | Gaps concerning this capability. |
| related | link-list | no | Other notes worth navigating to. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `active` | Part of the capability model and assessed in the matrix. | `merged`, `deprecated` |
| `proposed` | Candidate entry of the taxonomy, not yet used in the matrix. | `active`, `merged`, `deprecated` |
| `merged` | Terminal: folded into another capability; `superseded_by` names it. | none |
| `deprecated` | Dormant: no longer relevant to the domain model; kept for history. | `active` with `delta: reopened` |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `capability_class`: `basic-expectation`, `table-stakes`, `parity`, `differentiator`, `delighter`, `emerging-expectation`, `niche`, `potentially-unnecessary`, `unclassified`. Definitions: [capability-taxonomy.md](../references/capability-taxonomy.md) (capability classes).
- `capability_state`: `available`, `partially-available`, `planned`, `under-development`, `not-available`, `unknown`, `not-applicable`. Definitions: [capability-taxonomy.md](../references/capability-taxonomy.md) (capability states).
- `release_status`: `released`, `implemented-unreleased`, `in-development`, `proposed-in-pr`, `planned`, `hypothetical`, `missing`, `unverified`. Definitions: [capability-taxonomy.md](../references/capability-taxonomy.md) (release statuses).

## Relationships

- `gaps` ↔ gap `capabilities`: keep both sides in sync.
- `parent` → the parent capability (child-to-parent only); `depends_on` → prerequisite capabilities.
- `## Competitor states` rows link to competitor notes and evidence notes.
- The run's product-baseline `## Capability status` row for this capability carries the same release status.
- `evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).

## Body

Sections, their order and example lines: [`../templates/capability.md`](../templates/capability.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

Body table `## Competitor states`: columns, enum column and link columns are fixed by `body_tables` in [`registry.json`](registry.json) and checked by the validators (`TABLE_*`). One row per assessed competitor:

| Column | Content |
|---|---|
| Competitor | `[[CMP-NNNN]]` (link column). |
| State | One `capability_state` value (enum column); states defined in [capability-taxonomy.md §3](../references/capability-taxonomy.md#3-capability-states). |
| Evidence | `[[EV-NNNN]]` links (link column); `-` or `none` only with state `unknown` or `not-applicable`. |
| As of | Date of the assessment, `YYYY-MM-DD`. |

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.
- `validate-frontmatter.py`: the `## Competitor states` table has exactly the registry columns; `State` cells hold a `capability_state` value; `Competitor` and `Evidence` cells are wikilinks.
- `validate-research.py`: `product_state` is consistent with `product_release_status` (mapping below, registry `release_to_state`; `RES_CAPABILITY_STATE`); a capability whose `last_run` is the validated run has the same release status as its row in that run's baseline `## Capability status` table, and has a row there (`RUN_RELEASE_STATUS`).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `product_state` follows from `product_release_status`: `released` → `available` or `partially-available`; `implemented-unreleased`, `in-development`, `proposed-in-pr` → `under-development`; `planned` → `planned`; `hypothetical`, `missing` → `not-available`; `unverified` → `unknown`. `not-applicable` is never the own product's state ([capability-taxonomy.md §3](../references/capability-taxonomy.md#3-capability-states)); a capability the product deliberately does not offer is `missing` / `not-available`.
- A competitor state other than `unknown` needs evidence and an `As of` date (QG-05); missing evidence is `unknown`, never `not-available`.
- `status: merged` requires `superseded_by`.
- The class is never justified by competitor presence alone; never recommend a capability only because competitors have it.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: CAP-0007
type: capability
title: Recurring tasks
status: active
first_observed: 2026-09-14
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: changed
confidence: high
aliases:
  - Recurring tasks
  - Repeating tasks
tags: []
domain: planning
class: table-stakes
product_state: under-development
product_release_status: proposed-in-pr
evidence:
  - "[[EV-0012]]"
  - "[[EV-0031]]"
parent: "[[CAP-0002]]"
depends_on: []
gaps:
  - "[[GAP-0004]]"
related: []
---
```
