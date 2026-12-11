# Decision framework

Owner of: the recommendation values, the decision inputs, the decision table (including the limit on repeated `research-more`), the confidence of the recommendation, conditions that would change it, reshape proposals, and how the recommendation is phrased for the product owner. Finding and evidence confidence: [`evidence-policy.md`](evidence-policy.md#3-confidence-anchors). Assumption levels and frequency classes: [`discovery-methods.md`](discovery-methods.md). Slicing: [`scoping-and-stories.md`](scoping-and-stories.md). Dossier sections: [`../templates/dossier.md`](../templates/dossier.md).

Consult it in SOP step 13, and again in a `follow-up` iteration after results were read back.

## 1. Recommendation values

| Value | Means | Typical next step |
|---|---|---|
| `go` | Build the item in the proposed first slice; the problem is real for the target users, they want this kind of solution, it fits the product, it is feasible, and no blocking risk is known. | PO reviews story proposals and sets the success threshold before build ([`scoping-and-stories.md` §1](scoping-and-stories.md#1-slicing)); experiments of remaining feasibility and usability assumptions run alongside. |
| `reshape` | The problem is worth solving, but not in the shape the item proposes: a narrower segment, a different solution, or a smaller slice. | PO decides on the reshape proposal (§5); the item is rewritten or split. |
| `park` | Not now: the problem is real but the fit, a prerequisite or the value is missing; or the only driver is parity; or repeated research could not decide it. | Keep in backlog with a named revisit trigger: the observable event or evidence that would reopen it. |
| `stop` | Do not pursue: evidence speaks against the problem or its value, it conflicts with the product's strategy, or it carries a blocking risk no candidate avoids. | Close or reject the item with the dossier as reason. |
| `research-more` | The evidence is not sufficient to decide, and named research or experiments can close the gap. | Run the listed experiments or a `standard`/`deep` iteration. |
| `pending` | Only while the iteration is `in-progress` or `interrupted`, paired with `confidence: unknown`. Never in a frozen dossier or a completed iteration. | — |

Recommending against the epic (`stop`, `park`, `reshape`) is a valid and complete outcome of the research. It is not a failure to find support.

## 2. Inputs

Fill each input from findings before applying the table. Each input cites its findings `F-nnn`; an input without findings is `unknown`.

| Input | Values | Basis |
|---|---|---|
| Framing | `complete` / `gaps open` | `gaps open` while a vague epic's framing gaps (no identifiable user, problem or outcome, [`research-sop.md`](research-sop.md#epic-too-vague-to-frame)) are still unanswered by evidence. |
| Problem evidence | `strong` / `some` / `none` / `against` | The problem hypothesis, rated like an assumption's evidence level ([`discovery-methods.md`](discovery-methods.md#5-assumption-mapping)); `against` when confirmed findings contradict it. Stakeholder statements do not count ([`evidence-policy.md` §4a](evidence-policy.md#4a-stakeholder-statements)). |
| Users affected | frequency class `isolated` / `occasional` / `recurring` / `pervasive` / `unknown` + whether the segment is in `product.audiences` | [`discovery-methods.md`](discovery-methods.md#9-frequency-classes-for-problems), `problem` perspective. |
| Strategic fit | `aligned` / `neutral` / `conflicting` / `unknown` | `product-fit` findings against `product.vision_docs` and the backlog. |
| Prior-art landscape | `crowded` (many mature solutions) / `parity` (the main alternatives users compare with have it, the product does not) / `white space` (no comparable solution found in the channels searched) / `unknown` | `solutions` perspective; `market` when a parity claim triggered it ([`research-sop.md` step 5](research-sop.md#triggers-for-t-perspectives-standard-mode)). |
| Differentiation | a cited finding / `none` | Only needed when the landscape is `crowded`: a finding on what the product would do differently, or why its users need it in-product rather than in the mature alternatives. |
| Feasibility risk | `low` / `medium` / `high` / `unknown` | `feasibility` findings: architecture impact, technical risks, unknowns. |
| Key risks | `none known` / `mitigable` / `blocking` / `unknown` | `risk` findings (security, privacy, trust, legal, adoption). |
| Value evidence | `strong` / `some` / `none` / `unknown` | `value` findings when that perspective ran; otherwise user value from `problem` findings (cost of the current workaround, consequences) and business value from `product-fit` findings. `unknown` when neither gives a cited finding. |
| Riskiest value assumption | `supported` / `testable` / `contradicted` / `untestable` | The `desirability` or `viability` assumption of importance `high` with the weakest evidence level, from the assumptions table; with no such assumption, `supported`. |
| Riskiest delivery assumption | `supported` / `testable` / `contradicted` / `untestable` | The same for `feasibility` and `usability` assumptions. Ethical assumptions enter through key risks. |
| Leading candidate | the epic's solution (or its first slice) / another candidate / `none` | The opportunity tree, by the rule in [`discovery-methods.md` §3](discovery-methods.md#3-opportunity-solution-tree-for-one-item-step-11); the baseline never leads. |
| Earlier `research-more` | a count | Completed earlier iterations of this item, in an unbroken run back from this one, whose recommendation was `research-more`; `quick` iterations are not counted. |

Assumption statuses:

- `supported`: evidence level `strong`; or `some` resting on a concluded experiment with outcome `supported` ("criterion met", [`discovery-methods.md` §7](discovery-methods.md#7-reading-results-back-follow-up-iteration)), when the cap of [`evidence-policy.md` §3](evidence-policy.md#3-confidence-anchors) kept it below `strong`. The cap then limits confidence (§4), not the decision.
- `testable`: an experiment with a criterion exists and has not concluded. It satisfies `go` only for a delivery assumption that the first slice itself retires: the slice's stories carry the experiment, or an acceptance criterion measures it before release. A value assumption that is only `testable` is tested before building, never by building ([`scoping-and-stories.md` §1](scoping-and-stories.md#1-slicing)).
- `contradicted`: the experiment's outcome was `contradicted`, or confirmed findings speak against it, for the segment the item targets (after the segment split of [`discovery-methods.md` §8](discovery-methods.md#8-contradictory-feedback)).
- `untestable`: no experiment the team can run with current means could decide it.

Inputs not researched in this mode (for example `feasibility`, `ux` and `risk` in `quick`) are `unknown (not researched)`. Inputs of a failed or unavailable perspective are `unknown (perspective failed)`.

## 3. Decision table

Apply the rows in order; the **first** row whose conditions all hold gives the recommendation. Record which row fired and its inputs in the dossier's Recommendation section.

| Order | Recommendation | Conditions |
|---|---|---|
| 1 | `stop` | Any of: problem evidence `against`; strategic fit `conflicting` with a documented strategy (cited); key risks `blocking` and no solution candidate avoids them; riskiest value assumption `contradicted` for every segment and no alternative candidate serves the opportunity. |
| 2 | `go` | All of: mode is not `quick`; framing `complete`; problem evidence `strong`, or `some` with users affected `recurring` or `pervasive`; affected segment in `product.audiences`; strategic fit `aligned`; feasibility risk `low` or `medium`; key risks `none known` or `mitigable`; value evidence `some` or `strong`, and when the landscape is `crowded`, value evidence `strong` or a cited differentiation finding; riskiest value assumption `supported`; riskiest delivery assumption `supported`, or `testable` and retired by the first slice; leading candidate the epic's solution or its first slice. |
| 3 | `reshape` | All of: framing `complete`; problem evidence `strong`, or `some` with users affected `occasional` or more; strategic fit `aligned` or `neutral`; and any of: a candidate other than the epic's solution leads; the evidence covers a narrower segment than the item addresses, or the riskiest value assumption is `contradicted` for one segment and `supported` for another; feasibility risk `high` or key risks `blocking` for the full scope while a smaller slice avoids them. The reshape proposal (§5) names the shape. |
| 4 | `park` | Any of: (a) framing `complete`, problem evidence `strong`, or `some` with users affected `occasional` or more, and any of: strategic fit `neutral`; a prerequisite (dependency, platform capability, other backlog item) is missing; value evidence `none` while the problem is real; (b) parity only: the landscape is `parity` or `crowded`, the item's driver is that alternatives have it, problem evidence among `product.audiences` is `none` after searching for it, and the viability assumption behind the parity claim ("we lose deals without it") has evidence level `none`. The revisit trigger names the evidence that would reopen it (for (b): lost-deal notes, churn reasons or user requests from the audiences). |
| 5 | `park` | Mode is not `quick`; every other row fails, so the result would be `research-more`; and earlier `research-more` has reached `research.max_research_more_iterations` (default 2). The revisit trigger is the result of the blocking experiments or the missing data, listed as in row 6. |
| 6 | `research-more` | Everything else, in particular: framing `gaps open`; problem evidence `none`; problem evidence `some` with users affected `isolated` or `unknown`; any of strategic fit, feasibility risk, key risks or value evidence `unknown`; riskiest value assumption `testable` or `untestable`; no leading candidate while the other inputs hold; `quick` mode with no row 1, 3 or 4 match. The experiments or perspectives that would decide are listed. |

Rules that hold across the table:

- **Absence of evidence is not `against`.** A search that found nothing ([`evidence-policy.md`](evidence-policy.md#10-negative-results)) makes problem evidence `none`, which leads to `research-more` (or `park` by rows 4b and 5), never to `stop` on its own.
- **Parity is never a reason for `go`.** "Competitors have it" satisfies no condition of rows 2 and 3. It can support a viability assumption ("we lose deals without it") only when that assumption has its own evidence (lost-deal notes, churn reasons). When parity is the only driver and that evidence is missing, row 4b parks the item. `white space` is not proof of demand either: it may mean nobody needs it.
- **`crowded`** raises the bar for value evidence (row 2): the dossier says what the product would do differently or why users of the product need it in-product.
- **Repeated `research-more` ends.** Row 5 stops an item from cycling through iterations that cannot decide it. A `quick` iteration's `research-more` toward a `standard` run is its normal result: it is skipped when counting, neither counted nor breaking the run.
- The epic's solution gets no bonus for being in the epic.

## 4. Confidence of the recommendation

Separate from evidence and finding confidence. Critical inputs: problem evidence, users affected, strategic fit, feasibility risk, key risks, the riskiest value and delivery assumptions (and value evidence for `go`).

| Confidence | All of |
|---|---|
| `high` | Every critical input rests on findings of `high` confidence; no critical input `unknown`; no mandatory perspective failed or unavailable; no open contradiction on a critical input. |
| `medium` | The weakest critical input rests on `medium` findings; no critical input `unknown`, except feasibility or risk for a `stop` driven by row 1. |
| `low` | Any critical input rests on `low` findings or is `unknown`; or execution was `sequential-disclosed` and the reviewer found unresolved bias; or the mode was `quick`. |

The recommendation is capped by its weakest critical input: one `low` input means `low`, however strong the rest. `unknown` is not a valid confidence for a final recommendation; use `low` and say why.

An input that rests on a capped experiment finding ([`evidence-policy.md` §3](evidence-policy.md#3-confidence-anchors): stakeholder-recruited sample, prototype or stated preference, not replicated) is a `medium` input, so a `go` on it is at most `medium`. Name the cap and the replication that would lift it among the conditions that would change the recommendation (§5).

Exception for `research-more`: its confidence rates the judgement that the open inputs cannot be decided with the evidence at hand and that the listed research can decide them. The `unknown` inputs are its reason, not a cap. `high` when every open input is named with the search that failed to settle it and an experiment or perspective that can; `medium` when one of them lacks such a test; `low` when the gap itself is unclear.

## 5. Conditions that would change it, and reshape proposals

Every recommendation lists **conditions that would change it**: concrete, observable results that would move it to another row, each tied to an assumption or experiment. Example from TB-200 "Recurring cards" ([`discovery-methods.md` §10](discovery-methods.md#10-worked-example-tb-200-recurring-cards)): "If EXP-03 shows the job scheduler cannot create cards on a schedule, `go` becomes `reshape` to a template action the user triggers."

A `reshape` proposal names one or more of:

- **Narrower segment**: the segment for which evidence is `strong` (e.g. agency account leads instead of all users).
- **Different solution**: the leading candidate from the tree instead of the epic's, with the evidence that favors it.
- **Smaller slice**: the part that is feasible and safe now, with the first slice from [`scoping-and-stories.md`](scoping-and-stories.md#1-slicing).

For each: what changes against the item as written, which findings support it, which assumptions remain, and the relation of resulting stories (`refines`, `splits`, `replaces`).

## 6. Phrasing for the product owner

The Summary and Recommendation sections answer the nine decision questions in plain language, each answer tagged and cited, `[unknown]` where research could not answer:

1. **What was observed?** The strongest findings about the problem, not about the solution.
2. **Who is affected?** Segments with frequency class and its basis.
3. **Why does it matter?** The consequence for users and for the business.
4. **How strong is the evidence?** Problem evidence level, independence count, the recommendation's confidence and what caps it.
5. **How does it relate to the strategy?** Strategic fit with the cited vision or strategy document, overlaps with existing capabilities (released vs planned) and backlog items.
6. **What does not doing it cost?** The current workaround and its cost, as evidenced; `[unknown]` if not.
7. **Which solution directions exist?** The epic's solution, the alternatives and the baseline from the tree, with prior art.
8. **What should be validated first?** The riskiest assumptions and their experiments with success criteria.
9. **Which measurable outcome shows success?** The desired outcome, its success metrics and leading indicators; no invented targets. A threshold the evidence does not give is an open decision for the product owner before build ([`scoping-and-stories.md` §1](scoping-and-stories.md#1-slicing)).

Lead with the recommendation and its confidence in one sentence, then the answers. Write for a reader who will not open the register: every claim tagged and cited, no jargon from this skill beyond the recommendation value. Example opening, from TB-200: "Reshape [recommendation], confidence medium: agency account leads rebuild the same cards every week [signal] (E-004, E-006, E-009), but the evidence supports a weekly template action, not a repeat rule on every card (F-005, F-008); first validate that users understand the template action (EXP-02)."
