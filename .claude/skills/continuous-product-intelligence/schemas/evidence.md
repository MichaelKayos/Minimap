# Schema: Evidence (type `evidence`)

One note per source item that supports or contradicts a finding: a documentation page, release note, commit, pricing page, review, forum post, interview note. It records where the source is, when it was published and retrieved, what was observed (verbatim where possible), the interpretation and the limitations. Evidence classes, confidence anchors and the meaning of `origin_key` for independence are owned by [evidence-policy.md](../references/evidence-policy.md); source ranking by [source-evaluation.md](../references/source-evaluation.md).

- **ID format:** `EV-NNNN` (four or more digits, never reused; see [knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)). Example: `EV-0101`.
- **Folder:** `evidence/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `evidence`.
- **Template:** [`../templates/evidence.md`](../templates/evidence.md).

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
| confidence | enum:confidence | yes | Reliability of this one source (authenticity, accuracy, recency), anchored in evidence-policy.md; distinct from `evidence_class`, which says what kind of statement the source makes. |
| aliases | string-list | no | The current title first, then former titles and alternative names, so search and Obsidian find the note by name although the filename is the ID. |
| tags | string-list | no | Free tags for filtering; carry no validated meaning. |
| superseded_by | link | no | Note that replaces this one (merge or split); set together with a terminal status. |
| source_url | string | yes | URL of the source; for non-public authorized sources an internal reference such as `interview-2026-11-20-03`. |
| source_type | enum:source_type | yes | Kind of source. |
| publisher | string | yes | Organization or site that published it. |
| published | date-or-unknown | yes | Publication date of the source, or `unknown`. |
| retrieved | date | yes | Date the content was first captured; never changes. |
| subjects | link-list | yes | What the source is about: competitor, capability, segment or market-signal notes; for the own product the run's baseline `"[[PB-...]]"` plus the affected capability notes (never a literal `product`). |
| evidence_class | enum:evidence_class | yes | Epistemic class of what the source shows. |
| origin_key | string | yes | Canonical identifier of the original statement or observation (canonical URL of the original post); equal keys mean the sources are not independent. |
| author | string | no | Author or handle, when public. |
| claim_kind | enum:claim_kind | no | What kind of claim the source makes: `descriptive` (states what a product does), `marketing` (promotional wording), `comparative` (compares products, e.g. a vendor comparison page), `unknown`. Omitted means not assessed. |
| product_version | string | no | Version of the product the source refers to, or `unknown`. |
| duplicate_of | link | no | Earlier evidence note with the same `origin_key` (repost, mirror); the status stays as it is and the note counts no extra origin ([evidence-policy.md §5](../references/evidence-policy.md#5-independence-origin_key)). |
| related | link-list | no | Other evidence of the same origin or context. |
| archived_url | string | no | URL of an archived copy, when one exists. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `current` | `last_reviewed` within `evidence.freshness_days` for its area and still reachable. | `stale`, `retracted`, `superseded`, `unavailable` |
| `stale` | `last_reviewed` older than the freshness threshold; due for revalidation. | `current` (revalidated, new `last_reviewed`), `retracted`, `superseded`, `unavailable` |
| `retracted` | Terminal: the publisher withdrew or corrected it. | none |
| `superseded` | Terminal: replaced by a newer capture of the same source; `superseded_by` set. | none |
| `unavailable` | The source cannot be reached any more; `archived_url` used when present. | `current`, `stale` |

## Enums

- `delta`: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions: [research-delta-methodology.md](../references/research-delta-methodology.md) (delta classes).
- `confidence`: `high`, `medium`, `low`, `unknown`. Definitions: [evidence-policy.md](../references/evidence-policy.md) (confidence anchors).
- `source_type`:
  - `first-party-docs`: official documentation of the product or competitor
  - `release-notes`: official release notes or changelog
  - `source-code`: public source code or commit
  - `pricing-page`: official pricing or licensing page
  - `first-party-feedback`: feedback channel run by the vendor (own issue tracker excluded: see issue-tracker)
  - `independent-review`: independent evaluation or test
  - `community-discussion`: forum, Reddit-style board, chat community
  - `issue-tracker`: public issue or discussion thread
  - `research-publication`: academic or practitioner research
  - `market-analysis`: secondary market or analyst report
  - `social-media`: public social media post
  - `interview`: authorized user interview
  - `survey`: authorized survey result
  - `analytics`: authorized product analytics
  - `internal-doc`: internal document of the own product (PRD, roadmap, architecture)
  - `product-inspection`: the researcher's own hands-on trial, UI inspection or demo-account check of a product; pairs with `evidence_class: research-observation` (rank in [source-evaluation.md](../references/source-evaluation.md#source-ranking))
- `claim_kind`:
  - `descriptive`: states what a product does or how it works (documentation, release notes, inspection)
  - `marketing`: promotional wording (landing pages, launch posts, superlatives)
  - `comparative`: compares products, including a vendor's comparison page about rivals
  - `unknown`
- `evidence_class`:
  - `verified-fact`
  - `direct-user-statement`
  - `repeated-signal`
  - `research-observation`
  - `inference`
  - `hypothesis`

`evidence_class` definitions and their mapping to statement tags: [evidence-policy.md](../references/evidence-policy.md).

## Relationships

- `subjects` → the notes the source is about (one direction). Findings cite evidence through their own `evidence` field; `subjects` is not a mirror of those citations, the Obsidian backlinks pane shows every citing note.
- `duplicate_of` → the first evidence note of the same source; `related` → other evidence sharing context.
- Staging evidence candidates (`<AGENTKEY>-E001`) become EV notes in step 11; the provisional ID is never kept.

## Body

Sections, their order and example lines: [`../templates/evidence.md`](../templates/evidence.md), the single source of the body layout. Body conventions (the `# <ID> <title>` heading, statement tags, inline evidence links and the `## History` line format): [knowledge-management.md §5](../references/knowledge-management.md#5-body-conventions).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; `link` and `link-list` values are quoted wikilinks.
- `validate-references.py`: every wikilink resolves to a note in the KB; the ID is unique across the KB; no provisional ID (`<AGENTKEY>-F001`, `<AGENTKEY>-E001`) appears; `superseded_by` and `duplicate_of` targets exist.
- `validate-research.py`: a file of the own repository (by `source_url`, or a `source-code` / `internal-doc` note keyed `observation:product:`) is keyed `repo:<path>` without commit or line numbers (`RES_REPO_ORIGIN`, warning).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- `subjects` is never empty; staging `subjects` entries become links at merge, `new:<name>` entries the newly minted IDs.
- Only public or authorized sources (`sources.require_public_or_authorized`) (QG-04).
- `published` is `unknown` rather than guessed; `retrieved` is never after the run's `window_end` + 1 day.
- Evidence with the same `origin_key` counts as one independent source everywhere (QG-08).
- `confidence` rates this source alone; the confidence of a finding is set on the finding's note from all its evidence.
- `stale` is set from `evidence.freshness_days`, counted from `last_reviewed` ([evidence-policy.md §8](../references/evidence-policy.md#8-freshness-and-staleness)), when a due note is not revalidated this run (SOP step 17); the delta of affected findings may become `requires-validation`.

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: EV-0101
type: evidence
title: Forum thread asking for repeating tasks
status: current
first_observed: 2026-12-11
last_reviewed: 2026-12-11
last_run: "[[RUN-20261211-01]]"
delta: new
confidence: medium
aliases:
  - Forum thread asking for repeating tasks
tags: []
source_url: https://community.example.com/t/repeating-tasks/2231
source_type: community-discussion
publisher: Tallyboard Community
published: 2026-11-20
retrieved: 2026-12-11
subjects:
  - "[[UP-0004]]"
  - "[[FR-0009]]"
  - "[[GAP-0004]]"
evidence_class: direct-user-statement
origin_key: https://community.example.com/t/repeating-tasks/2231
author: unknown
product_version: v2.4.0
related: []
---
```
