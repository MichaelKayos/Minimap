# Opportunity management

How opportunities are framed, kept apart from solutions and experiments, arranged as an Opportunity Solution Tree, and carried to recommendations and backlog candidates. Used in SOP steps 19 and 22 ([`research-sop.md`](research-sop.md)) and by the `opportunity` perspective ([`../agents/opportunity-discovery.md`](../agents/opportunity-discovery.md)). Fields: registry types `opportunity`, `recommendation`, `backlog-candidate` in [`../schemas/registry.json`](../schemas/registry.json). Scoring: [`prioritization-framework.md`](prioritization-framework.md). How this feeds a team's discovery routine: [`continuous-discovery.md`](continuous-discovery.md).

## 1. Opportunity, solution, experiment

| Concept | What it is | Where it lives | Example (Tallyboard) |
|---|---|---|---|
| **Opportunity** | An unmet need, pain or desire of a segment, worth addressing because it moves a product outcome. Phrased from the user's side. | `OPP` note in `opportunities/`. | "Team leads cannot see next week's load before committing to new work." |
| **Solution** | One possible way to address an opportunity. A proposal, never a decision. | String list item in the opportunity's `## Potential solutions`. | "Capacity bar per person on the board." |
| **Experiment** | A test of one assumption behind an opportunity or solution, with a success criterion. | List item in the opportunity's `## Validation experiments`; results become evidence notes. | "Five interviews: do leads plan capacity weekly? Pass if four of five do." |

Rules:

- An opportunity statement contains no solution. "Users need a capacity bar" is a solution in disguise; rewrite it as the need it serves.
- Solutions are not entities: no IDs, no statuses, no scores. This keeps the KB from treating ideas as commitments. A solution becomes concrete only as a recommendation or backlog candidate (§8).
- Experiments are designed by the skill as **proposals**; the skill runs only desk research itself. Interviews, surveys and product experiments are run by people; their results enter the KB as evidence (`source_type` `interview`, `survey` or `analytics`, `evidence_class` `research-observation` or `direct-user-statement`).

## 2. The Opportunity Solution Tree in the KB

```
Outcome (named in the root opportunity's ## Outcome)
└── OPP-0003  root opportunity            parent: none (field omitted)
    ├── OPP-0008  child opportunity        parent: "[[OPP-0003]]"
    │   ├── S1 solution (## Potential solutions)
    │   │   └── X1 experiment (## Validation experiments)
    │   └── S2 solution
    └── OPP-0011  child opportunity        parent: "[[OPP-0003]]"
```

- **Outcome.** The product outcome an opportunity tree serves, taken from the vision documents or stated by the product owner. Root opportunities (no `parent`) name it in `## Outcome` with its source; an outcome the KB inferred is tagged `[inference]` and listed as an open question for the product owner.
- **Hierarchy.** A child opportunity is a narrower need within its parent (a segment, a moment in the journey, a sub-job). Set `parent` on the child only; the tree is read from `parent` links. Keep the tree at most three opportunity levels deep; deeper splits usually describe solutions.
- **Solutions.** Under `## Potential solutions`, one list item per solution: `- S1 [hypothesis] <solution> (assumptions A1, A3; related: [[GAP-0012]])`. Keep at least two alternatives where the evidence allows, to avoid fixing on the first idea.
- **Experiments.** Under `## Validation experiments`: `- X1 tests A1 · method: <interview | survey | prototype test | analytics query | desk research> · pass if: <criterion> · status: planned | running | done · result: <[[EV-NNNN]] or none>`.
- **Updates per run.** Step 19 updates the tree: new opportunities attached to an existing parent where they fit, solutions and experiments added or marked done, results linked. The opportunity inventory report shows the tree.

## 3. Opportunity attributes

The body sections, their order and example lines are those of [`../templates/opportunity.md`](../templates/opportunity.md); the table names the template section where an attribute needs words.

| Attribute | Frontmatter field | Body section (template) |
|---|---|---|
| Problem (the opportunity statement, §4) | `problems` | `## Problem to solve` |
| Outcome | – | `## Outcome` (root opportunities; children name their parent) |
| Audience | `segments` | `## Affected audience` |
| User value | `score_user_impact` | `## Expected user value` |
| Business value | `score_business_value` | `## Expected business value` (no invented figures) |
| Strategic alignment | `strategic_alignment`, `score_alignment` | `## Strategic alignment` |
| Competitive weaknesses | `competitors` | `## Competitive context` |
| Evidence, trends | `evidence`, `market_signals` | `## Supporting evidence`, inline citations everywhere |
| Gaps | `gaps` | – |
| Competing explanations | – | `## Competing explanations` (§5) |
| Open assumptions | – | `## Open assumptions` (§5) |
| Potential solutions | – | `## Potential solutions` (§2) |
| Validation experiments | – | `## Validation experiments` (§2) |
| Success metrics | – | `## Success metrics` (outcome measures, with baseline value or `unknown`) |
| Priority | `priority_class`, `attractiveness`, ten `score_*` fields, `effort`, `reach` | `## Priority rationale` (rationale line) |
| Confidence | `confidence` | – |
| Backlog | `backlog_refs` (existing product backlog items) | – |
| Tree position | `parent` | – |

`reach` is set only from first-party data or a stated, evidenced count for a period; otherwise omit it.

## 4. Finding and framing opportunities

Sources, each needing evidence:

- Confirmed or recurring user problems without a good answer in the product or the market.
- Weaknesses shared across competitors (the same complaint about several of them).
- Durable market signals that change what users expect (`durability` `durable` or `emerging`, not `hype`).
- Clusters of related gaps that point to one underlying need.
- Unnecessary work users do (manual steps, workarounds, context switches).

Frame each as: `<segment> <wants to | struggles to> <job or outcome> because <obstacle>`, linked to its problems. Prefer depth on a few meaningful opportunities over a long list.

## 5. Competing explanations and open assumptions

- **Competing explanations.** For every opportunity, list at least one other explanation of the evidence (for example: "complaints come from one large customer's workflow, not the segment"; "users ask for capacity planning, but the real issue is unclear task estimates"). Each explanation names the evidence that would tell it apart. The critical reviewer checks this section.
- **Open assumptions.** Number them `A1`, `A2`, ... and classify each: desirability (users want it), viability (it serves the business), feasibility (it can be built), usability (users can use it). Mark the riskiest assumption; the first experiment tests it.
- An opportunity with untested riskiest assumptions stays `identified` or `validating`, whatever its attractiveness.

## 6. Lifecycle

| Status | Meaning | Set by |
|---|---|---|
| `identified` | Recorded from evidence; not yet tested. | Lead |
| `validating` | At least one experiment or follow-up research is running. | Lead |
| `validated` | The need is confirmed (confidence at least `medium`) and the riskiest assumption has passed a test. | Lead, citing the experiment's evidence |
| `prioritized` | Ranked for action in this run: its priority class is `critical-gap`, `high-priority`, `competitive-necessity` or `strategic-differentiator` ([`prioritization-framework.md`](prioritization-framework.md#5-priority-class-decision-table)). Not a commitment. | Lead |
| `in-delivery` | The product owner committed to delivering a solution; the baseline tracks the work (`in-development`, `proposed-in-pr`, `implemented-unreleased`). | Human decision only (`DEC` note) |
| `delivered` | The baseline shows the solution `released`. | Lead, from the baseline |
| `monitoring` | Watching: after delivery for its success metrics, or before action while signals are not strong enough (`priority_class: monitor`). | Lead |
| `deferred` | Not now, by decision. | Human decision only |
| `rejected` | Not at all, by decision. | Human decision only |
| `superseded` | Merged into or replaced by another opportunity (`superseded_by`). | Lead |

Delta classes for these transitions: [`research-delta-methodology.md`](research-delta-methodology.md#3-status-transitions-and-their-delta-class).

## 7. No premature conversion

- An opportunity is not a requirement. The KB never writes acceptance criteria, specifications or implementation tasks into an opportunity note.
- Every backlog candidate declares its `candidate_kind`:
  - **`delivery`**: work that builds or changes the product. Allowed only when its recommendation's `priority_class` is neither `needs-validation` nor `unassessed` and the candidate's `confidence` is at least `medium`. Below that bar the recommendation is to validate, and no delivery candidate is created.
  - **`discovery`**: work that produces evidence, not product: a spike, an interview round, a survey, a prototype test, an analytics query, each testing a named assumption or open question with a pass criterion. Allowed below the bar, because it is how an item gets over it. Its scope and acceptance criteria describe the learning (what is tested, how, what result decides), never product behaviour.
- The validator rejects a `delivery` candidate below the bar; the critical review checks that a `discovery` candidate contains no product requirement in disguise.
- Recommendations and backlog candidates are proposals. The skill never changes a roadmap, never creates tickets in an external tracker, never edits product code, and never sets a human-only status without a recorded decision.

## 8. From opportunity to recommendation to backlog candidate

1. **Recommendation (`REC`, status `proposed`).** Created in step 22 for items whose priority class calls for action (`critical-gap`, `high-priority`, `competitive-necessity`, `strategic-differentiator`), and for `needs-validation` items as a validation recommendation. `addresses` links the gaps, opportunities and problems; `priority_class` follows [`prioritization-framework.md`](prioritization-framework.md#5-priority-class-decision-table). The body answers the nine questions of §9.
2. **Backlog candidate (`BLC`, status `proposal`, `requires_po_review: true`, `candidate_kind` per §7).** Created from a recommendation when §7 allows it: a `delivery` candidate from an action recommendation, a `discovery` candidate from a validation recommendation (one per experiment worth a team's time); `recommendation` links its REC, `problems`, `gaps`, `opportunities` and `evidence` link its basis. Its body follows [`../templates/proposed-backlog-item.md`](../templates/proposed-backlog-item.md), whose banner line `Proposal — requires product-owner review. Not an approved requirement.` stays in every version.
3. **Human decision.** The product owner's answer is recorded as a `DEC` note (`decided_by`, `decided_on`, `decision_source`, `recommendations`); only then may the REC become `accepted`, `rejected`, `deferred` or `implemented`, the BLC `po-accepted` or `po-rejected`, and the opportunity `in-delivery`, `deferred` or `rejected` ([`knowledge-management.md` §6](knowledge-management.md#6-lifecycle-statuses)); the backing `DEC` note has `status: decided`. `exported` and `external_ref` are set only when a human exported the candidate or explicitly authorized the export. Recording: [`continuous-discovery.md`](continuous-discovery.md#4-recording-human-decisions).

## 9. The nine decision-support questions

Every recommendation answers nine questions, one body section each, in the order of [`../templates/recommendation.md`](../templates/recommendation.md) (what was observed; who is affected; why it matters; strength of the evidence; relation to product strategy; consequence of not addressing it; possible solution directions; what to validate before implementation; measurable outcome). An answer the evidence cannot give is written `[unknown]` with what would answer it.

Answers 1 to 4 carry statement tags and evidence links; answer 7 lists at least two directions where possible, tagged `[recommendation]` or `[hypothesis]`; answer 9 names a metric and its current value or `unknown`, never an invented target figure.

## 10. Backlog candidate content

The body sections of a `BLC`, their order and example lines are those of [`../templates/proposed-backlog-item.md`](../templates/proposed-backlog-item.md). Content rules: `## Proposed scope` states in and out of scope; `## Initial acceptance criteria` are observable, few and marked initial; `## Related research IDs` names the problems, gaps, opportunities, evidence, the REC and the run. QG-16 checks the evidence links; `python <skill_root>/scripts/validate-research.py` checks the PO-review rules (a candidate without a recorded decision is `proposal` with `requires_po_review: true`) and the delivery bar of §7. The body's `## Priority` section repeats the REC's priority class, the attractiveness and confidence of the items it addresses, the effort, the candidate kind and the REC's rationale line, so a reader sees value, certainty and cost side by side.

## 11. Early-stage products

For `product.stage` `idea` or `mvp` the gap inventory is a weak guide: there are few released capabilities to measure, public samples are too small to show frequency ([`prioritization-framework.md`](prioritization-framework.md#1-criteria-and-anchors)), and most items end `needs-validation` or `unassessed`. Shift the weight of the run's recommendations accordingly:

- **Outcome first.** Make sure every root opportunity names the outcome the product is meant to move (from the vision documents, else `[inference]` plus an open question for the product owner, [`continuous-discovery.md`](continuous-discovery.md#2-outcome-framing)).
- **Assumption tests over gap closing.** For the highest-ranked opportunities, name the riskiest assumption (§5) and propose a `discovery` backlog candidate or validation recommendation for it. Gaps are still recorded where evidence shows them, measured against the baseline's `release_basis` ([`gap-analysis-methodology.md`](gap-analysis-methodology.md#1-what-a-gap-is)).
- **Say it in the executive summary.** State that the stage limits what the evidence can show, and which first-party research (interviews, analytics) would change that.
