# Schema: Opportunity (type `opportunity`)

One note per opportunity: a customer need, pain or desire worth addressing, framed as an outcome for a segment, never as a solution. Opportunities link down to problems, gaps and signals and up to parent opportunities, so they form an opportunity solution tree. Potential solutions and validation experiments are listed in the body without converting them into requirements. Method: [opportunity-management.md](../references/opportunity-management.md).

- **ID format:** `OPP-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `OPP-0002`.
- **Folder:** `opportunities/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `opportunity`.
- **Template:** [`../templates/opportunity.md`](../templates/opportunity.md).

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
| problems | link-list | yes | User problems the opportunity addresses. |
| segments | link-list | yes | Target segments. |
| strategic_alignment | enum:alignment | yes | Fit with vision and strategy. |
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
| evidence | link-list | yes | Evidence for the underlying problems, trends or competitive weaknesses. |
| parent | link | no | Parent opportunity in an opportunity solution tree. |
| gaps | link-list | no | Gaps that belong to this opportunity. |
| market_signals | link-list | no | Market signals that support it. |
| competitors | link-list | no | Competitors whose weaknesses or moves shape it. |
| effort | enum:effort | no | Effort size from an engineering estimate; `unknown` when none exists. |
| reach | string | no | Reach as evidenced (e.g. `segment SEG-0001, size unknown`); `unknown` when not evidenced, never estimated. |
| backlog_refs | string-list | no | References to existing items in the product's own backlog. |
| decision | link | no | Decision note (`status: decided`) behind a human-only status (`in-delivery`, `deferred`, `rejected`) or priority class (`deferred`, `rejected`); the alternative is a decided DEC note listing this opportunity in `related`. |
| related | link-list | no | Other notes worth navigating to. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `identified` | Recorded; not yet validated. | `validating`, `deferred`, `rejected`, `superseded` |
| `validating` | Validation experiments are running. | `validated`, `identified`, `deferred`, `rejected` |
| `validated` | Evidence confirms need and value. | `prioritized`, `deferred`, `rejected` (human-only), `monitoring` |
| `prioritized` | Ranked for action in this run: its `priority_class` is `critical-gap`, `high-priority`, `competitive-necessity` or `strategic-differentiator`. Set by the lead; not a product-owner commitment. | `in-delivery`, `deferred`, `rejected` (human-only), `validated`, `monitoring` |
| `in-delivery` | **Human-only.** A recorded decision commits to delivering a solution; the baseline tracks the work. | `delivered`, `prioritized` |
| `delivered` | A release addresses it. | `monitoring` |
| `monitoring` | Outcome or market is watched for change. | `validating`, `deferred`, `rejected` |
| `deferred` | **Human-only.** Dormant: postponed by the product owner. | `identified`, `validating` |
| `rejected` | **Human-only.** Terminal: the product owner decided not to pursue it. | `identified` with `delta: reopened` |
| `superseded` | Terminal: merged or split; `superseded_by` set. | none |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `alignment`:
  - `strong`: directly serves the stated vision and target segments
  - `partial`: serves the strategy for some segments or with conditions
  - `weak`: loosely related to the strategy
  - `misaligned`: contradicts the vision, positioning or business model
  - `unknown`: strategy documents do not decide it
- `priority_class`: `critical-gap`, `high-priority`, `competitive-necessity`, `strategic-differentiator`, `needs-validation`, `monitor`, `low-priority`, `deferred`, `rejected`, `unassessed`. Definitions: [prioritization-framework.md](../references/prioritization-framework.md) (priority classes).
- `attractiveness`: `very-high`, `high`, `medium`, `low`, `unknown`. Definitions: [prioritization-framework.md](../references/prioritization-framework.md) (derivation of attractiveness from the scores).
- `effort`: `xs`, `s`, `m`, `l`, `xl`, `unknown`. Definitions: [prioritization-framework.md](../references/prioritization-framework.md) (effort sizes; `unknown` when no engineering estimate exists, never guessed).

## Relationships

- `problems` ↔ user-problem `opportunities`.
- `gaps` ↔ gap `opportunities`.
- `market_signals` ↔ market-signal `opportunities`.
- `parent` → the parent opportunity (child-to-parent only).
- `competitors` → competitor notes (one direction).
- Recommendations link here through `addresses`, backlog candidates through `opportunities`.
- `evidence` → evidence notes (one direction; evidence `subjects` names what a source is about, not every note citing it).

## Body

Sections, their order and example lines: [`../templates/opportunity.md`](../templates/opportunity.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.
- `validate-research.py`: `in-delivery`, `deferred`, `rejected` and the priority classes `deferred` and `rejected` require a `DEC` note with `status: decided` linked in `decision` or listing the note in its `related` (`RES_NO_DECISION`).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `problems` is never empty; an opportunity without a user problem is a solution idea and goes into a recommendation instead (QG-07).
- Every open opportunity has all ten scores (a value or `unknown`), `attractiveness`, `priority_class` and a rationale (QG-13).
- `reach` and `effort` are never estimated without evidence (QG-15).
- `in-delivery`, `deferred` and `rejected` are human-only: set only from a `DEC` note with `status: decided`, cited in the `## History` line. `prioritized` is set by the lead from this run's priority class (knowledge-management §6).
- `status: superseded` requires `superseded_by`.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: OPP-0002
type: opportunity
title: Routine work plans itself
status: validating
first_observed: 2026-09-14
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: strengthened
confidence: medium
aliases:
  - Routine work plans itself
tags: []
problems:
  - "[[UP-0004]]"
segments:
  - "[[SEG-0001]]"
strategic_alignment: strong
priority_class: needs-validation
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
  - "[[EV-0031]]"
  - "[[EV-0101]]"
gaps:
  - "[[GAP-0004]]"
market_signals:
  - "[[MS-0002]]"
competitors:
  - "[[CMP-0003]]"
effort: unknown
reach: unknown
backlog_refs: []
related: []
---
```
