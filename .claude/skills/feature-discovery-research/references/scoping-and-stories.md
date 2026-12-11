# Scoping and story proposals

Owner of: slicing the item into first slice, later and out of scope; the success threshold and instrumentation of the first slice; the story proposal format; the INVEST check; non-functional criteria; what never goes into a story; the product-owner review banner; the relation of proposals to the original epic. Opportunities, assumptions and experiments come from [`discovery-methods.md`](discovery-methods.md); tags and citations follow [`evidence-policy.md`](evidence-policy.md). File layout: [`../templates/story-proposal.md`](../templates/story-proposal.md); fields: [`../schemas/registry.json`](../schemas/registry.json) (type `story-proposal`).

Consult it in SOP step 12, after the tree and the assumptions table are complete, and in a `follow-up` iteration when results change the scope.

## 1. Slicing

Input: the opportunity tree, the leading solution candidate per targeted opportunity, the assumptions table with its riskiest assumptions, feasibility and risk findings.

1. **Pick the riskiest value assumption**: the `desirability` or `viability` assumption with importance `high` and the weakest evidence level ([`discovery-methods.md`](discovery-methods.md#5-assumption-mapping)). A first slice is proposed for build only when it is `supported` ([`decision-framework.md` §2](decision-framework.md#2-inputs)). When the decision is `reshape` while it is still `testable`, the reshape proposal names the shape and the experiment, and story proposals are written only for what that experiment needs (as for `research-more`). The first slice is never the means of learning whether users want it: an unsupported value assumption is tested by its experiment first, and the scope names that experiment as what the slice waits for.
2. **Cut the first slice** so that it delivers one complete, thin workflow end to end for the segment with the strongest evidence: a user starts, finishes and gets the outcome, even if narrow. Depth before breadth: one segment, one platform, one job done fully, rather than every platform done partly. In real use the slice confirms the value assumption through its leading indicator, and it may retire `feasibility` and `usability` assumptions: the story that does so names the experiment, or the acceptance criterion that measures it before release.
3. **Success threshold and instrumentation.** When the evidence gives no threshold for the success metric (a documented target, a measured baseline), the dossier's proposed scope lists "set the success threshold for <metric>" as an open decision for the product owner before build, and the first slice includes an instrumentation story that measures the metric and its current baseline. The skill never fills in the number.
4. **Later**: increments that widen the slice (more segments, platforms, edge cases, convenience) or depend on the first slice's results. Each names the assumption or result it waits for.
5. **Out of scope**: parts of the epic not proposed, each with a reason: no evidence of need, served by an existing capability, contradicted by evidence, too risky for the value shown, or belongs to another item.

Done when: the dossier's proposed scope names the first slice with the value assumption it rests on, the workflow it completes and the delivery assumptions it retires; the success threshold is evidenced or listed as an open PO decision with an instrumentation story; every part of the epic's solution appears in exactly one of first slice / later / out; and every "out" has a reason with citation or `[unknown]`.

Step 12 runs before the recommendation (step 13). Slice from the evidence as it stands. In `quick` mode step 12 writes the scope cut only, without story proposals. When the decision inputs already match the `stop` or `park` row of [`decision-framework.md`](decision-framework.md#3-decision-table), record that no slice is proposed and why, and write no stories. After step 13, revisit scope and stories once: for `stop` or `park`, remove the story proposals written in this iteration and say so in the scope section; for `research-more`, keep only stories the experiments need; for `reshape`, align the slice and relations (§6) with the reshape proposal.

## 2. Story proposal format

One file per story in `stories/STORY-nn.md` (frontmatter fields from the registry: `priority`, `size`, `opportunities`, `evidence`, `depends_on`, `requires_po_review: true`, `status: proposal`). The body holds the content below; headings and their order come from [`../templates/story-proposal.md`](../templates/story-proposal.md).

1. **Banner** (first line of the body, verbatim): `> Proposal — requires product-owner review. Not an approved requirement.`
2. **Title**: outcome-oriented, verb first ("Mark a card done while offline").
3. **Story**: either a user story `As a <segment>, I want <capability>, so that <outcome>.` or a job story `When <situation>, I want to <motivation>, so I can <outcome>.` Use the job story when the situation matters more than the role. The segment and the outcome come from findings and carry tag and citation.
4. **Context**: why this story, which opportunity `O-nn` it serves, which assumption `A-nn` it tests or depends on, relevant findings `F-nnn`.
5. **Acceptance criteria** in Given/When/Then, one behavior each:
   `Given <state>, when <action>, then <observable result>.`
   Criteria are testable and observable; no implementation details unless a feasibility finding requires them.
6. **Non-functional criteria** (§4).
7. **Priority**: `must` (the first slice fails without it), `should` (first slice is weaker without it), `could` (nice in the first slice), `later` (after the first slice), `unknown` (no basis yet).
8. **Size**: the registry enum `size`; this rule also governs effort in the dossier's Feasibility section and the tree's comparison. `xs`–`xl` only when evidence supports it (a feasibility finding, a spike result, a comparable past change in the repository cited as `repo:<path>@<commit>`); otherwise `unknown`. Never estimate from intuition.
9. **Dependencies**: other stories (`depends_on`), backlog items (`tracker:<ref>`), technical prerequisites from feasibility findings.
10. **Evidence**: the E-IDs the story rests on (also in `evidence`).
11. **Relation to the item** (§6).

## 3. INVEST check

Run it on each proposal; fix or note each failure in the context section.

| Criterion | Check |
|---|---|
| Independent | Can ship and be tested without another proposal, or the dependency is in `depends_on`. |
| Negotiable | States the need and outcome; leaves the solution detail to the team. |
| Valuable | The "so that" names a user or business outcome backed by a finding or an assumption under test. |
| Estimable | The team could size it; when `size: unknown`, the missing information is named. |
| Small | Fits one iteration of the team; otherwise split along workflow steps, segments, platforms or data variations. |
| Testable | Every acceptance criterion has an observable result. |

## 4. Non-functional criteria

Derive them from risk and feasibility findings, not from a generic list. Each cites the finding it comes from and is written as a Given/When/Then or a measurable constraint. Typical sources: security and privacy findings (data cached on devices, access after revocation), reliability (no data loss on sync conflict), performance (load time on slow networks), accessibility, compatibility (supported platforms), ISO/IEC 25010:2023 characteristics named in the dossier's Feasibility section. Thresholds appear only when evidence provides them (a documented service level, a measured baseline); otherwise the criterion says what must be measured and the threshold is `[unknown]` for the product owner to set.

## 5. What never goes into a story as a requirement

- An unvalidated assumption stated as fact. Write it as `[hypothesis] (A-nn, tested by EXP-nn)` in the context and, if an acceptance criterion depends on it, mark that criterion `[hypothesis]` with the same reference.
- Invented numbers (targets, user counts, effort) or invented users and quotes.
- Competitor parity as the reason ("because Vendor X has it"); the reason is the user outcome.
- Implementation decisions not backed by a feasibility finding.
- Content from sources that are excluded or not authorized.
- Anything the product owner has not seen: proposals are never written into the tracker unless the write-back policy explicitly allows it ([`writeback-policy.md`](writeback-policy.md)).

## 6. Relation to the original epic

Each proposal and the dossier's proposed scope state how they relate to the item as written:

| Relation | Meaning |
|---|---|
| `refines` | Same problem and solution direction, made concrete and smaller. |
| `splits` | One of several parts the epic is cut into; the others are named (later or other stories). |
| `replaces` | A different solution candidate for the same opportunity, because evidence favors it over the epic's solution; the reason cites findings. |

Write it as a line `Relation to <item_ref>: refines | splits | replaces — <reason>` in the story body. A `replaces` relation means the recommendation will be `reshape` ([`decision-framework.md`](decision-framework.md)); check it in the revisit after step 13 (§1).

## Example

Illustrative content from the separate fictional item `TB-200` "Recurring cards" ([`discovery-methods.md` §10](discovery-methods.md#10-worked-example-tb-200-recurring-cards)), with that item's IDs; the actual headings follow the template.

```markdown
---
id: STORY-01
type: story-proposal
title: Have this week's routine cards on the board on Monday
status: proposal
priority: must
size: unknown
opportunities:
- O-01
evidence:
- E-004
- E-006
- E-009
- E-027
depends_on: []
iteration: ITER-02
requires_po_review: true
---

> Proposal — requires product-owner review. Not an approved requirement.

## Story
When a new week starts, I want my routine cards for each client to be on the board already, so I can plan the week without rebuilding the list. Agency account leads re-create these cards by hand every week [signal] (E-004, E-006, E-009).

## Context
Serves O-01. Rests on A-01, supported: EXP-01 met its criterion, confidence medium (PO-recruited sample) (E-027). Retires A-03 in use: acceptance criterion 3 measures it. Depends on A-02 [hypothesis] (A-02, tested by EXP-03).

## Acceptance criteria
- Given a board with a weekly template column, when a new week starts, then a copy of each template card appears in "This week" with its due date moved by seven days.
- Given a copied card, when I open it, then it shows which template it came from.
- Given a first-time user, when they set up the weekly template, then they can say when the next copies will appear [hypothesis] (A-03, tested by EXP-02).

## Non-functional criteria
- Given a template card assigned to someone who left the board, when the copy is created, then it is unassigned; from F-012 (E-016).

## Priority, size, dependencies
must (first slice fails without it); size unknown until EXP-03 concludes; depends on the scheduler finding F-010.

## Evidence
E-004, E-006, E-009 (feedback board, forum, support ticket); E-027 (EXP-01 tally, ITER-02).

## Relation
Relation to TB-200: replaces — a weekly template action instead of a repeat rule on any card, because the evidence covers weekly routines of account leads (F-005).
```

A second proposal, STORY-02 "Measure routine cards created and missed per week", is the instrumentation story of §1: the success threshold for "fewer missed routine tasks" is an open decision for the product owner.
