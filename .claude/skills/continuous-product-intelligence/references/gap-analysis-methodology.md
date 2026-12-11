# Gap analysis methodology

How to find, describe, track and close product gaps. Used in SOP step 18 ([`research-sop.md`](research-sop.md)) and by the `capability`, `ux`, `engineering`, `security` and `opportunity` perspectives when they report gap findings. Fields and statuses: [`../schemas/registry.json`](../schemas/registry.json) type `gap` and [`../schemas/product-gap.md`](../schemas/product-gap.md); note layout: [`../templates/product-gap.md`](../templates/product-gap.md). Scores and priority classes: [`prioritization-framework.md`](prioritization-framework.md). Delta classes: [`research-delta-methodology.md`](research-delta-methodology.md).

## 1. What a gap is

A **gap** is a shortfall of the **released** product against a **user problem** or a **market expectation** of a target segment, described as the difference between a current state and a desired state.

- A gap is anchored in the product baseline: the current state is what the baseline shows as `released` ([`../schemas/product-baseline.md`](../schemas/product-baseline.md)), measured against the baseline's declared `release_basis` (tagged releases, a release branch, or the default branch for a product that users get from it, typical of an MVP without releases; [SOP step 4](research-sop.md#step-4-product-baseline)). Planned, in-PR or merged-unreleased work does not close the gap; it moves it to `in-progress`. Gap notes and the gap inventory name the basis in use.
- A gap is anchored in a need: at least one linked user problem (`problems`), or evidence that the target segment expects the capability. A competitor having a feature is not, on its own, a gap (§8).
- A gap is not a solution. `desired_state` describes what users can achieve, not what to build. Solution directions are listed separately and stay proposals.
- A gap differs from an **opportunity** ([`opportunity-management.md`](opportunity-management.md)): the gap measures the product against a known need; the opportunity is a space of unmet needs worth exploring, which may contain several gaps or none.

## 2. Gap types

`gap_type` takes exactly one value. Choose the type that names where the shortfall lies; when two fit, choose the one the evidence speaks to most directly and mention the other in the description.

| `gap_type` | The product falls short in | Example (Tallyboard) |
|---|---|---|
| `functional` | A capability users need to do a job is missing or incomplete. | No recurring tasks. |
| `ux` | The capability exists but is hard to find, learn or use (onboarding, discoverability, cognitive load, error recovery). | Bulk edit exists but users do not find it. |
| `workflow` | Steps across capabilities do not connect end to end; users leave the product to finish a job. | Planning ends in an export to a spreadsheet for weekly review. |
| `quality` | Reliability, performance, data integrity or other quality characteristics hurt users. | Board loads slowly above 500 cards. |
| `security-privacy` | Access control, data protection, auditability, data ownership or trust expectations are unmet. | No per-board permissions. |
| `integration` | Interoperability, import/export, APIs or ecosystem connections are missing. | No calendar sync. |
| `accessibility` | Users with disabilities cannot complete jobs (keyboard, screen reader, contrast). | Drag and drop without keyboard alternative. |
| `commercial` | Pricing, licensing, packaging or distribution block adoption or retention. | No plan for teams under five seats. |
| `strategic` | The product cannot serve a segment or position it claims in its vision. | Claims "for agencies" but lacks client-facing views. |
| `market-expectation` | A basic expectation or table stake of the target market is unmet, evidenced by market and user evidence rather than one user problem. | No mobile access in a market where it is a basic expectation. |
| `competitive` | Users demonstrably choose, switch or compare on a difference to competitors. Needs user evidence of that choice. | Trial users report choosing an alternative for its timeline view. |

## 3. Identifying a gap

Inputs: the current baseline's `## Capability status` table, capability notes (`product_state`, `product_release_status`, `class`, `## Competitor states`), user problems, feature requests, market signals, segments, the vision documents, and the perspectives' gap findings in staging.

1. **Start from needs.** For each user problem with status `candidate` or `confirmed`, ask whether a `released` capability solves it for the affected segment. Not at all, or only partly: candidate gap linked via `problems`.
2. **Translate requests into problems.** A feature request is a proposed solution. Map it to its underlying problem (`problems` on the request) and build the gap on the problem; the request is evidence, not the gap.
3. **Check market expectations.** For each capability with `class` `basic-expectation`, `table-stakes` or `emerging-expectation` whose product state is not `available`: candidate gap of type `market-expectation` (or a more specific type), only when evidence shows the target segment expects it (user statements, independent reviews, an `established` market signal).
4. **Add quality, UX, security and accessibility findings** that show a user impact. Findings without user, viability or positioning impact stay in the perspective's report, not in the gap inventory.
5. **Use competitor states as context only.** They feed `competitors` and `score_competitive_urgency`; they do not create a gap by themselves.
6. **Deduplicate against existing gaps** (step 11 rules): a candidate that describes the same shortfall for the same segment maps to the existing `GAP` ID; a narrower or broader candidate is linked via `related` or `dependencies`, or replaces the old gap with `superseded_by`.
7. **Describe current state from the baseline only.** Name the release status and basis (`[fact] Not available in release 3.2 ([[PB-20261211-01]])`). Work in progress is mentioned with its release status, never as available.

A gap note may be created when all of these hold:

- [ ] `problems` is non-empty, or `evidence` contains evidence of a market expectation of a target segment.
- [ ] `current_state` describes the released state, with the baseline as basis.
- [ ] `desired_state` describes a user outcome, not a feature.
- [ ] At least one evidence link; statements tagged per [`evidence-policy.md`](evidence-policy.md).
- [ ] `gap_type`, `segments` and `severity` set (`unknown` allowed for severity, with the reason).
- [ ] No existing gap describes the same shortfall.

## 4. Gap attributes

Every attribute of a gap lives in exactly one place. The body sections, their order and example lines are those of [`../templates/product-gap.md`](../templates/product-gap.md); the table names the template section where an attribute needs words.

| Attribute | Frontmatter field | Body section (template) |
|---|---|---|
| ID, title | `id` (= filename), `title` | Heading `# GAP-NNNN <title>` |
| Description | – | `## Description` (includes the answers of §8 for gaps with competitive context) |
| Segments, job to be done | `segments`; the linked problem's `jtbd` | `## Affected users and JTBD` (quotes the problem's JTBD, adds the gap-specific angle) |
| User problem | `problems` | `## User problem` |
| Current state | `current_state` (one line) | `## Current product state` (detail, release status, baseline link) |
| Desired state | `desired_state` (one line) | `## Desired product state` |
| User impact, severity | `score_user_impact`, `severity` (anchors §5) | `## User impact` (also justifies the severity) |
| Business impact | `score_business_value` | `## Business impact` (no invented figures) |
| Competitors | `competitors` | `## Competitive context` (states with evidence and date) |
| Dependencies | `dependencies` | `## Dependencies` |
| Validation approach | `validation` (one line) | `## Suggested validation` (what to test, how, success signal) |
| Solution directions | – | `## Potential solution directions` (tagged `[recommendation]` or `[hypothesis]`, at least two where possible) |
| Related backlog items | `backlog_refs` | `## Related backlog items` (§9) |
| Priority | `priority_class`, `attractiveness`, ten `score_*` fields, `effort` | `## Priority rationale` (rationale line, [`prioritization-framework.md`](prioritization-framework.md#6-rationale-line)) |
| Contradicting evidence | – | `## Contradicting evidence` |
| Evidence | `evidence` | Inline citations in every section |
| Confidence; first observed, last reviewed | `confidence`; `first_observed`, `last_reviewed` | – |
| Linked capability, opportunity | `capabilities`, `opportunities` | – |
| Lifecycle status, resolution | `status`, `resolved_by` | `## History` line of the run that changed it |

## 5. Severity

`severity` rates the consequence for an affected user **per occurrence**. How often it occurs is `score_recurrence`; how many users it reaches is `reach`. Do not let frequency or audience size raise severity.

| `severity` | Anchor |
|---|---|
| `critical` | Blocks a core job of a target segment with no reasonable workaround, or causes loss of data, a security or privacy breach, or legal exposure; or evidence shows it rules the product out for a target segment. |
| `high` | Significantly degrades a core job; the workaround is costly, error-prone or requires leaving the product; evidence of abandonment or switching attributed to it. |
| `medium` | Noticeable friction in a core job with a reasonable workaround, or a significant problem in a secondary job. |
| `low` | Minor inconvenience or cosmetic issue; users rarely mention consequences. |
| `unknown` | The consequence is not established by evidence. State what would establish it. |

`critical` with `confidence` `low` or `unknown` is allowed and leads to `needs-validation`, never silently to a lower severity.

## 6. Lifecycle

| From | To | Condition | Set by | Required with the change |
|---|---|---|---|---|
| (none) | `open` | Criteria of §3 met. | Lead | Delta `new`. |
| `open` | `validating` | A validation activity from `## Suggested validation` is under way (experiment, follow-up research, interview round). | Lead | Name the activity and its expected evidence. |
| `validating` | `open` | Validation paused or inconclusive. | Lead | Result in `## Suggested validation`. |
| `open`, `validating` | `accepted` | A recorded decision to address the gap (`DEC` note, or a linked backlog candidate set `po-accepted`). | Human decision only | `DEC` link in the History line. |
| `open`, `validating`, `accepted` | `in-progress` | The baseline shows the addressing capability as `in-development`, `proposed-in-pr` or `implemented-unreleased` (open PR, active development, or merged but not released). | Lead, from the baseline | Release status and PR or branch in `## Current product state`; delta cause `internal`. |
| `in-progress` | `open` (or `accepted` if a decision exists) | The PR was closed unmerged or development stopped. | Lead, from the baseline | Reason in History. |
| any open status | `resolved` | The baseline shows the addressing capability `released`, and the released behaviour meets `desired_state` for the gap's segments. | Lead, from the baseline | `resolved_by` = release and baseline, e.g. `"3.3.0 (PB-20261211-01)"`; delta `resolved`, cause `internal`. |
| any open status | `wont-address` | A recorded decision not to address it. | Human decision only | `DEC` link; `priority_class: rejected`. |
| any open status | `outdated` | The evidence behind the gap no longer holds (retracted, refuted, the description became wrong). | Lead | Evidence of invalidity. |
| any open status | `no-longer-relevant` | The gap is real but no longer matters: segment dropped, scope changed. | Lead, citing the strategy source or decision | Source in History. |
| any status | `superseded` | Merged into or replaced by another gap. | Lead | `superseded_by`. |
| `resolved`, `wont-address`, `outdated`, `no-longer-relevant` | `open` | Regression after release, user evidence that the release did not meet the desired state, new evidence, or a revisited decision. | Lead (a revisited `wont-address` needs a new decision) | Delta `reopened` with cause; rescore. |

Rules:

- An open PR or a merged-but-unreleased change **never** resolves a gap. A release that meets only part of the desired state keeps the gap open or `in-progress` and updates `current_state`; a remaining, separable part may become a new gap linked via `related`.
- `accepted` and `wont-address` express human decisions; the lead never sets them on its own judgement.
- `resolved` gaps stay in the inventory and appear under "recently resolved" in the gap inventory for one run after resolution.

## 7. Reassessing open gaps each run

For every gap not in a terminal status, in step 18:

1. Compare linked capabilities' release status in this baseline with the previous baseline; apply §6 (`in-progress`, `resolved`, back to `open`).
2. Check new and revalidated evidence for the gap and its linked problems; if all linked problems are `addressed`, `outdated` or `no-longer-relevant`, decide whether the gap is resolved, outdated or still stands on market-expectation evidence.
3. Update competitor context and severity where evidence changed. Cap the gap's `confidence` at the highest `confidence` among its linked problems: a gap is never surer than the need it rests on. A gap without linked problems (market-expectation evidence only) takes the confidence of that evidence.
4. Rescore in step 20 and set the delta class in step 21.
5. Gaps of areas whose perspective was not run or was carried forward are not reviewed this run (see [`research-delta-methodology.md`](research-delta-methodology.md#6-not-reviewed-vs-unchanged)), unless the baseline diff touches them.

## 8. Avoiding parity recommendations

"A competitor has it" is a capability-matrix fact, not a reason to build. Before a gap with competitive context is recorded or recommended, answer in its `## Description`:

1. Which user problem or market expectation of which segment does it address? (Evidence required.)
2. Does addressing it fit the vision and positioning? (`score_alignment`.)
3. What do users lose if the product does not address it? (User evidence, not competitor marketing.)
4. Is there a better answer to the same problem than copying the competitor's solution?

If 1 has no evidence, record the competitor state in the capability note and stop: no gap. If 2 is answered "misaligned", the gap may exist but becomes `low-priority` ([prioritization table](prioritization-framework.md#5-priority-class-decision-table) row 5) and the product owner sees the tension. Recommendations derived from gaps state the user problem first; a recommendation of the form "match competitor X" fails QG-12.

## 9. Gaps and backlog references

- **Existing backlog items** of the product (issues, tickets, backlog files found via `docs.backlog` or the repository) that already address or discuss the gap go into `backlog_refs` as plain strings (issue key, URL or path). They are evidence of planning, never of release.
- **Backlog candidates** the skill proposes are `BLC` notes; the link runs from the candidate to the gap (`gaps` on the BLC). The gap does not list its candidates in frontmatter; the backlinks show them, and the gap inventory report lists them.
- A linked backlog candidate set `po-accepted` is a recorded decision and allows `accepted` (§6). Being `exported` or appearing in `backlog_refs` moves the gap no further; only the baseline moves it to `in-progress` or `resolved`.
