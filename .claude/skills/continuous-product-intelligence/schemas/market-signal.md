# Schema: Market signal (type `market-signal`)

One note per market, technology, regulatory, expectation, competitor-move or pricing development that may change what the product's users need or expect. Each signal is judged for durability (durable trend versus hype) and links to the opportunities and competitors it affects.

- **ID format:** `MS-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `MS-0002`.
- **Folder:** `market-signals/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `market-signal`.
- **Template:** [`../templates/market-signal.md`](../templates/market-signal.md).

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
| signal_type | enum:signal_type | yes | Kind of development. |
| durability | enum:durability | yes | Assessment of how lasting the development is. |
| origin | enum:signal_origin | yes | Whether the cause is outside the product (market) or inside (own product development); feeds the external/internal split of the delta report. |
| evidence | link-list | yes | Evidence for the signal; at least two independent sources for `durable`. |
| competitors | link-list | no | Competitors involved. |
| opportunities | link-list | no | Opportunities the signal supports or threatens. |
| related | link-list | no | Other notes worth navigating to. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `emerging` | First evidence; durability not established. | `established`, `fading`, `refuted`, `outdated` |
| `established` | Confirmed across independent sources over time. | `fading`, `outdated` |
| `fading` | Evidence declining. | `established`, `outdated`, `refuted` |
| `refuted` | Terminal: evidence shows the signal was wrong. | `emerging` with `delta: reopened` |
| `outdated` | Terminal: no longer current. | `emerging` with `delta: reopened` |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `signal_type`:
  - `trend`: industry or user-behaviour trend
  - `technology`: new or changing technology
  - `regulation`: law, standard or compliance requirement
  - `expectation-shift`: users now expect something they did not before
  - `competitor-move`: a competitor's strategic move affecting the market
  - `pricing-shift`: change in market pricing or licensing norms
- `durability`:
  - `durable`: sustained across independent sources and time
  - `emerging`: early but growing
  - `hype`: attention without adoption evidence
  - `unclear`
- `signal_origin`:
  - `external`: caused by the market, competitors, technology or regulation
  - `internal`: caused by the own product's development

## Relationships

- `opportunities` ↔ opportunity `market_signals`.
- `competitors` → competitor notes (one direction).
- `evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).

## Body

Sections, their order and example lines: [`../templates/market-signal.md`](../templates/market-signal.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `durability: durable` requires evidence from at least two independent `origin_key` values over more than one run or publication date.
- No invented market sizes or adoption numbers (QG-15).

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: MS-0002
type: market-signal
title: Teams expect task boards to automate routine work
status: emerging
first_observed: 2026-12-11
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: new
confidence: low
aliases:
  - Teams expect task boards to automate routine work
tags: []
signal_type: expectation-shift
durability: emerging
origin: external
evidence:
  - "[[EV-0044]]"
  - "[[EV-0118]]"
competitors:
  - "[[CMP-0003]]"
opportunities:
  - "[[OPP-0002]]"
related: []
---
```
