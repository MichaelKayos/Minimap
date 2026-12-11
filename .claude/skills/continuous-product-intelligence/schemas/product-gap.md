# Schema: Product gap (type `gap`)

One note per gap between what the own product does (per the run's baseline) and what target users need or the market expects: functional, UX, workflow, quality, security and privacy, integration, accessibility, commercial, strategic, market-expectation or competitive. It carries the current and desired state, the affected segments and problems, the ten prioritization scores, attractiveness and priority class. A gap is a problem-side statement; solution directions are listed in the body and turned into recommendations separately.

- **ID format:** `GAP-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `GAP-0004`.
- **Folder:** `gaps/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `gap`.
- **Template:** [`../templates/product-gap.md`](../templates/product-gap.md).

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
| gap_type | enum:gap_type | yes | Kind of gap. |
| segments | link-list | yes | Segments affected. |
| problems | link-list | yes | User problems the gap causes or leaves unsolved. |
| severity | enum:severity | yes | Severity of the gap for the affected segments. |
| current_state | string | yes | One line: what the product does today, per the run's baseline. |
| desired_state | string | yes | One line: what the affected users need to be able to do. |
| validation | string | yes | How to validate the gap before acting (interview, prototype test, analytics query), or `unknown`. |
| priority_class | enum:priority_class | yes | Priority class from step 20. |
| attractiveness | enum:attractiveness | yes | Attractiveness derived from the scores, independent of effort. |
| score_user_impact | score | yes | Score for user impact: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_severity | score | yes | Score for problem severity: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_recurrence | score | yes | Score for recurrence: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_evidence | score | yes | Score for evidence strength: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_alignment | score | yes | Score for strategic alignment: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_market_expectation | score | yes | Score for market expectations: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_competitive_urgency | score | yes | Score for competitive urgency: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_differentiation | score | yes | Score for differentiation potential: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_business_value | score | yes | Score for business value: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| score_risk_reduction | score | yes | Score for risk reduction: 0 to 3 or `unknown`, anchors in prioritization-framework.md. |
| evidence | link-list | yes | Evidence for the gap. |
| competitors | link-list | no | Competitors that close this gap (evidence in the capability rows). |
| capabilities | link-list | no | Capabilities concerned. |
| dependencies | link-list | no | Notes the resolution depends on (capabilities, other gaps). |
| opportunities | link-list | no | Opportunities this gap belongs to. |
| backlog_refs | string-list | no | References to existing items in the product's own backlog or issue tracker (e.g. `#412`); never created by the skill. |
| resolved_by | string | no | Release that resolved the gap and the baseline that shows it, `"<release> (<baseline ID>)"`, e.g. `"3.3.0 (PB-20261211-01)"`; the PR or commit goes into the History line. Required with `status: resolved`. |
| effort | enum:effort | no | Effort size from an engineering estimate; `unknown` when none exists. |
| decision | link | no | Decision note (`status: decided`) behind a human-only status (`accepted`, `wont-address`) or priority class (`deferred`, `rejected`); the alternative is a decided DEC note listing this gap in `related`. |
| related | link-list | no | Other notes worth navigating to. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `open` | Gap exists and is not being worked on. | `validating`, `accepted`, `in-progress`, `resolved`, `wont-address`, `outdated`, `superseded`, `no-longer-relevant` |
| `validating` | Validation per `validation` is running. | `open`, `accepted`, `wont-address`, `outdated`, `no-longer-relevant` |
| `accepted` | **Human-only.** The product owner accepted it for work: a decided `DEC` note in `decision` or listing the gap in `related` (also when the decision accepted a backlog candidate for this gap). | `in-progress`, `resolved`, `wont-address` |
| `in-progress` | The baseline shows work: `in-development`, `proposed-in-pr` or `implemented-unreleased` for the concerned capability. | `resolved`, `open`, `accepted` |
| `resolved` | Dormant: closed by a release; `resolved_by` set. | `open` with `delta: reopened` (regression or incomplete fix) |
| `wont-address` | **Human-only.** Terminal: the product owner decided not to close it; `priority_class: rejected`. | `open` with `delta: reopened` |
| `outdated` | Terminal: the evidence no longer holds. | `open` with `delta: reopened` |
| `superseded` | Terminal: merged or split; `superseded_by` set. | none |
| `no-longer-relevant` | Terminal: strategy or segments changed. | `open` with `delta: reopened` |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `gap_type`:
  - `functional`: a capability is missing or incomplete
  - `ux`: the capability exists but is hard to find, learn or use
  - `workflow`: an end-to-end workflow breaks between steps
  - `quality`: reliability, performance or other ISO/IEC 25010 quality shortfall
  - `security-privacy`: security, privacy, data ownership or trust shortfall
  - `integration`: missing or weak interoperability with other tools
  - `accessibility`: barrier for users with disabilities
  - `commercial`: pricing, licensing or packaging blocks adoption
  - `strategic`: positioning or vision is not served
  - `market-expectation`: the market now expects it, regardless of specific competitors
  - `competitive`: named competitors close it and users switch or compare on it
- `severity`: `critical`, `high`, `medium`, `low`, `unknown`. Anchors: [gap-analysis-methodology.md §5](../references/gap-analysis-methodology.md#5-severity) (consequence per occurrence).
- `priority_class`: `critical-gap`, `high-priority`, `competitive-necessity`, `strategic-differentiator`, `needs-validation`, `monitor`, `low-priority`, `deferred`, `rejected`, `unassessed`. Definitions: [prioritization-framework.md](../references/prioritization-framework.md) (priority classes).
- `attractiveness`: `very-high`, `high`, `medium`, `low`, `unknown`. Definitions: [prioritization-framework.md](../references/prioritization-framework.md) (derivation of attractiveness from the scores).
- `effort`: `xs`, `s`, `m`, `l`, `xl`, `unknown`. Definitions: [prioritization-framework.md](../references/prioritization-framework.md) (effort sizes; `unknown` when no engineering estimate exists, never guessed).

## Relationships

- `problems` ↔ user-problem `gaps`.
- `capabilities` ↔ capability `gaps`.
- `opportunities` ↔ opportunity `gaps`.
- `competitors` → competitor notes; `dependencies` → capability or gap notes (one direction).
- Recommendations link here through `addresses`, backlog candidates through `gaps`.
- `evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).

## Body

Sections, their order and example lines: [`../templates/product-gap.md`](../templates/product-gap.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.
- `validate-research.py`: `status: resolved` requires `resolved_by` (`RES_RESOLVED_BY`) naming the baseline ID (`RES_RESOLVED_BASELINE`), and every capability in `capabilities` is `released` in that baseline's `## Capability status` table (`RES_RESOLVED_NOT_RELEASED`); `accepted`, `wont-address` and the priority classes `deferred` and `rejected` require a `DEC` note with `status: decided` linked in `decision` or listing the gap in its `related` (`RES_NO_DECISION`); a completed baseline, deep or incremental standard run warns about open gaps it did not review (`RUN_GAP_NOT_REVIEWED`); a gap the run touched has exactly one `## History` line for the run (`RUN_HISTORY_MISSING`, `RUN_HISTORY_DUPLICATE`).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- Merged-unreleased or open-PR work sets `in-progress`, never `resolved` (QG-06).
- Human-only statuses and priority classes are cited in the `## History` line with their `DEC` note.
- Every open gap has all ten scores (a value or `unknown`), `attractiveness`, `priority_class` and a one-line rationale under `## Priority rationale` (QG-13).
- `effort` stays `unknown` without an engineering estimate; effort never lowers attractiveness.
- A `competitive` gap needs user value or vision fit in `## User impact`, not only competitor presence (QG-12).
- `status: superseded` requires `superseded_by`.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: GAP-0004
type: gap
title: No recurring tasks
status: in-progress
first_observed: 2026-09-14
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: changed
confidence: high
aliases:
  - No recurring tasks
tags:
  - planning
gap_type: functional
segments:
  - "[[SEG-0001]]"
problems:
  - "[[UP-0004]]"
severity: medium
current_state: Tasks are created one by one; a recurring-tasks PR is open but not merged.
desired_state: Routine tasks reappear on the board on a set schedule without manual copying.
validation: Prototype test with five team leads from SEG-0001
priority_class: competitive-necessity
attractiveness: high
score_user_impact: 3
score_severity: 2
score_recurrence: 3
score_evidence: 2
score_alignment: 3
score_market_expectation: 2
score_competitive_urgency: 2
score_differentiation: 1
score_business_value: unknown
score_risk_reduction: 1
evidence:
  - "[[EV-0012]]"
  - "[[EV-0031]]"
  - "[[EV-0101]]"
competitors:
  - "[[CMP-0003]]"
capabilities:
  - "[[CAP-0007]]"
dependencies: []
opportunities:
  - "[[OPP-0002]]"
backlog_refs:
  - "#412"
effort: unknown
related: []
---
```
