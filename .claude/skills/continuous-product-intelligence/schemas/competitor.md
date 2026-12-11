# Schema: Competitor (type `competitor`)

One note per product, tool or workflow that the target users could choose instead of the own product: direct and indirect competitors, emerging entrants, open-source and commercial alternatives, substitutes and manual workflows (spreadsheets, email). It holds the evidence-backed profile (audience, value proposition, pricing, licensing, release cadence, strengths, weaknesses, complaints, direction). Capability states per competitor live in the capability notes' `## Competitor states` tables, not here, so the matrix has one home.

- **ID format:** `CMP-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `CMP-0003`.
- **Folder:** `competitors/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `competitor`.
- **Template:** [`../templates/competitor-profile.md`](../templates/competitor-profile.md).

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
| category | enum:competitor_category | yes | Kind of alternative. |
| licensing | enum:licensing | yes | Licensing model as observed on first-party sources. |
| website | string | yes | Canonical first-party URL. |
| discovered_by | enum:discovered_by | yes | How the competitor entered the KB. |
| last_release_seen | string | yes | Latest release version or date seen in first-party release notes, or `unknown`. |
| evidence | link-list | yes | Evidence notes supporting the profile; `[]` only while `status: emerging` and confidence `unknown`. |
| segments | link-list | no | Segments the competitor targets. |
| pricing_summary | string | no | One-line summary of the public pricing, e.g. `Free up to 5 users; paid per seat`; details and evidence in the body. |
| release_cadence | string | no | Observed cadence, e.g. `monthly minor releases`, or `unknown`. |
| related | link-list | no | Other notes worth navigating to (capabilities it leads on, market signals). |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `active` | Tracked in full every run where the competitive perspective runs. | `watch`, `inactive`, `discontinued`, `out-of-scope` |
| `watch` | Tracked with lighter checks (indirect relevance, low overlap). | `active`, `inactive`, `discontinued`, `out-of-scope` |
| `emerging` | New entrant; evidence still thin. | `active`, `watch`, `inactive`, `out-of-scope` |
| `inactive` | No release or public activity within the time window; kept in the matrix. | `active`, `watch`, `discontinued` |
| `discontinued` | Terminal: the product was shut down or abandoned (evidence required). | `active` with `delta: reopened` (relaunch) |
| `out-of-scope` | Terminal: after review not an alternative for the target segments. | `watch`, `active` with `delta: reopened` |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `competitor_category`:
  - `direct`: same job, same segments, similar solution
  - `indirect`: same job solved differently or for adjacent segments
  - `emerging`: new entrant whose positioning is not settled
  - `substitute`: different product category users employ for the same job
  - `manual-workflow`: non-product workaround (spreadsheets, email, paper)
- `licensing`:
  - `open-source`: OSI-approved license
  - `source-available`: source public under a non-OSI license
  - `commercial`: proprietary, paid
  - `freemium`: proprietary with a free tier
  - `mixed`: open core or several license tiers
  - `unknown`
- `discovered_by`:
  - `config-seed`: listed under `competitors.known` in the configuration
  - `discovery`: found by the competitive perspective's discovery strategy
  - `user-report`: named by users in feedback or community sources

## Relationships

- `segments` → segment notes; segments do not link back (use the Obsidian backlinks pane).
- Capability notes reference the competitor in their `## Competitor states` table; keep one row per assessed competitor there instead of listing capabilities here.
- Gap, opportunity, feature-request (`competitors_offering`) and market-signal notes link to the competitor in their `competitors` fields.
- `evidence` → evidence notes; evidence about this competitor names it in its `subjects` (one direction, not a mirror; the backlinks pane shows every citing note).

## Body

Sections, their order and example lines: [`../templates/competitor-profile.md`](../templates/competitor-profile.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- Profile claims come from first-party sources, release notes, source code or independent user reports; marketing claims stay tagged `[signal]` or `[unknown]` until verified (QG-05).
- `discontinued` requires an evidence note showing the shutdown.
- `evidence: []` is allowed only with `status: emerging` and `confidence: unknown`.
- No invented adoption figures, revenue or market share (QG-15).

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: CMP-0003
type: competitor
title: Competitor Alpha
status: active
first_observed: 2026-09-14
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: changed
confidence: medium
aliases:
  - Competitor Alpha
  - Alpha Boards
tags:
  - task-boards
category: direct
licensing: freemium
website: https://alpha.example.com
discovered_by: config-seed
last_release_seen: "5.2 (2026-11-28)"
evidence:
  - "[[EV-0012]]"
  - "[[EV-0044]]"
segments:
  - "[[SEG-0001]]"
pricing_summary: Free up to 5 users; paid plans per seat
release_cadence: monthly minor releases
related:
  - "[[CAP-0007]]"
---
```
