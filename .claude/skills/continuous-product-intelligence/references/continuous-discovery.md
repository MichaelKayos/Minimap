# Continuous discovery

How the skill's runs feed a product team's continuous discovery practice: outcome framing, weekly touchpoints, assumption testing, Opportunity Solution Tree updates, interview snapshots, and the loop back from product decisions. The skill supplies evidence, structure and questions; people talk to users and decide. Opportunity concepts and the tree layout are owned by [`opportunity-management.md`](opportunity-management.md); run cadence and scheduling by [`automation-and-scheduling.md`](automation-and-scheduling.md).

## 1. Role of the skill

- **It does:** keep the evidence and the opportunity tree current between team conversations; surface new user problems, signals and contradictions; propose assumptions to test and experiments to run; record results and decisions so the next run builds on them.
- **It does not:** replace direct contact with users, run interviews or surveys, choose outcomes, or decide. Public feedback is not the whole market; the quality report says which segments only public sources represent.

## 2. Outcome framing

1. Read the product outcomes from `product.vision_docs` (and the roadmap, if it states outcomes rather than features).
2. Write them as measurable outcomes in root opportunities' `## Outcome` section, with their source. An outcome the KB had to infer is tagged `[inference]` and raised as an open question for the product owner until confirmed.
3. Attach every opportunity to an outcome through the tree (`parent` links up to a root). An opportunity that serves no outcome is listed in the opportunity inventory as "unattached" and scores `score_alignment` per the evidence, often low.
4. Success metrics of opportunities and recommendations measure the outcome, not output (not "feature shipped").

## 3. Weekly touchpoints

The weekly `incremental` light run (cadence: [`automation-and-scheduling.md`](automation-and-scheduling.md)) gives a team material for its weekly customer touchpoints:

- **Before the touchpoint:** the executive summary lists new and strengthened user problems, `requires-validation` items and the riskiest open assumptions. Turn these into interview questions about past behaviour ("tell me about the last time you planned next week"), not into feature questions.
- **After the touchpoint:** notes of interviews held by the team (stored where `docs.research` or `docs.feedback` point) are picked up by the next run as interview snapshots (§6).
- **When no first-party research exists:** the reports say so; confidence of opportunities resting only on public sources follows the anchors in [`evidence-policy.md`](evidence-policy.md), and the recommendation's "validate before building" names the interviews that would close the gap.

## 4. Recording human decisions

Product decisions close the loop between research and product. Every decision about a recommendation, backlog candidate, gap or opportunity is recorded as a `DEC` note:

| Field | Content |
|---|---|
| `decided_by` | The role or name as the source gives it (`product owner`, a team name). Never guessed. |
| `decided_on` | Date of the decision, or `unknown` when the source has none. |
| `decision_source` | Where the decision was made and can be checked: issue URL, meeting note path, message reference, or `conversation with <role> on <date>` when the user stated it in the session. |
| `recommendations` | The `REC` notes the decision answers (`[]` if it answers none). |
| `related` | Gaps, opportunities and backlog candidates it affects. |

Rules:

- Record a decision only when a source states it. Silence, a merged PR, or a backlog item appearing in the product's tracker is evidence for the baseline or `backlog_refs`, not a decision.
- `status: decided` once recorded from a source; `proposed` when the session only drafted a decision for the human to confirm, including the proposed decisions the lead creates by the mechanical trigger of [`prioritization-framework.md` §5](prioritization-framework.md#5-priority-class-decision-table) (demand against weak strategic fit); `revisited` when a later decision changes it (link the new `DEC` via `superseded_by` on the old one when it replaces it). A proposed `DEC` that the product owner answers becomes `decided` with the real `decided_by`, `decided_on` and `decision_source`.
- After recording, apply the human-only statuses it authorises ([`knowledge-management.md`](knowledge-management.md#6-lifecycle-statuses)) on the affected notes: set the affected note's `decision` link to the `DEC` (gap, feature request, opportunity, recommendation, backlog candidate) and cite the `DEC` in their History lines.
- The body states the decision, its reasoning as given, conditions or revisit triggers ("revisit when ... " or a date), and the evidence the decision-makers saw.

## 5. Assumption testing

1. Each run, collect the riskiest untested assumptions of opportunities with priority class `needs-validation`, `strategic-differentiator` or `high-priority` (assumption lists: [`opportunity-management.md`](opportunity-management.md#5-competing-explanations-and-open-assumptions)).
2. Propose one small experiment per assumption, cheapest first: desk research the skill can do itself in the next run; interviews, surveys, prototype tests or analytics queries for the team.
3. When a result arrives, record it as evidence, update the experiment's status and result, and reassess the opportunity's status and confidence. A failed riskiest assumption weakens the opportunity (`weakened`, or `rejected` only by decision).

## 6. Interview snapshots

When first-party research exists (interview notes, survey results, support logs the configuration points to and the user is authorised to share), the lead turns each interview into one evidence note with `source_type: interview`, `evidence_class: direct-user-statement` for quotes or `research-observation` for the researcher's observation, and a body in snapshot form:

- **Who:** segment link and context; no names or personal data.
- **Quotes:** verbatim, tagged `[user-statement]`.
- **Story:** the specific past situation the person described.
- **Opportunities heard:** links to existing `OPP` notes or a proposed new one.
- **Assumptions touched:** which `A<n>` it supports or contradicts.

Statements from one interview share one `origin_key` and count as one independent source.

## 7. Opportunity Solution Tree updates per run

In step 19 of every run that dispatches the `opportunity` perspective, and in `focused` runs touching an opportunity:

- [ ] New opportunities attached under a parent or a root with an outcome.
- [ ] Experiments with results marked `done` and linked to evidence.
- [ ] Statuses updated per [`opportunity-management.md`](opportunity-management.md#6-lifecycle).
- [ ] Opportunities whose problems were all `addressed` or `outdated` reassessed.
- [ ] The opportunity inventory report shows the tree and the changes since the previous run.

## 8. Closing the loop in the next run

Step 3 of every run loads the `DEC` notes decided since the previous run. Then:

- Decided items are not recommended again unchanged. A new recommendation on a rejected or deferred item is made only on new evidence or a met revisit trigger, cites the earlier decision, and says what changed.
- Deferred items with a revisit date or trigger that has passed are listed in the executive summary.
- Accepted backlog candidates are traced through the baseline (`in-progress`, `resolved`) and their success metrics are watched (`monitoring`).
- The quality report lists recommendations and proposed `DEC` notes still awaiting a decision, with their age in runs (runs since `first_observed`); the executive summary lists the proposed `DEC` notes under "Decisions needed from the product owner".
