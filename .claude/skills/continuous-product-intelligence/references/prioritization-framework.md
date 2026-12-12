# Prioritization framework

Owner of scoring: the ten criteria and their anchors, the weights, the attractiveness band, the priority classes and the rationale line. Used in SOP step 20 ([`research-sop.md`](research-sop.md)) for every open gap and opportunity, and in step 22 for recommendations. Fields and enums are those of [`../schemas/registry.json`](../schemas/registry.json); confidence anchors are owned by [`evidence-policy.md`](evidence-policy.md); delta classes by [`research-delta-methodology.md`](research-delta-methodology.md).

Three principles hold throughout:

- **Attractiveness, confidence and effort are three separate things.** Attractiveness says how much addressing the item is worth; confidence says how sure the KB is; effort says what it costs. They are shown side by side and never folded into one number.
- **Unknown stays unknown.** A criterion without evidence is scored `unknown`, not guessed as a middle value. Reach, effort and financial impact are never invented.
- **No false precision.** Reports show bands and classes, never decimals. The weighted mean is an internal step.

## 1. Criteria and anchors

Each criterion is a frontmatter field of type `score` on gaps and opportunities: `0`, `1`, `2`, `3` or `unknown`. Score from the evidence linked to the item (and to its linked problems, requests, capabilities and signals); cite the deciding evidence in the rationale line (§6).

| Field | Asks | 0 | 1 | 2 | 3 | `unknown` when |
|---|---|---|---|---|---|---|
| `score_user_impact` | How much does the problem hurt the affected users' job? | No noticeable effect on the job. | Minor friction; a cheap workaround exists. | Slows or degrades a core job of a segment; workarounds are costly or error-prone. | Blocks a core job, or causes loss of data, money or trust for a segment. | The affected job or segment is not identified. |
| `score_severity` | How bad is the consequence? Derived, not judged separately. | `severity: low` | `severity: medium` | `severity: high` | `severity: critical` | `severity: unknown`. |
| `score_recurrence` | How often does it occur? Derived from the `frequency` of linked user problems (highest wins). | `isolated` | `occasional` | `recurring` | `pervasive` | No linked problem; all linked problems have `frequency: unknown`; or no linked problem's frequency rests on a sample of at least 20 relevant items or on first-party data covering the user base (count-only classes, [`user-research-methodology.md`](user-research-methodology.md#frequency-classes)). |
| `score_evidence` | How strong is the evidence? Count independent sources by distinct `origin_key`. Never `unknown`: no evidence scores 0. Shown beside the priority; **not part of the attractiveness mean** (§3), because confidence already carries evidence strength. | Only `inference` or `hypothesis`, or no evidence. | Exactly one independent source. | Two independent sources or more, or one `verified-fact` / first-party source; but less than the bar for 3. | At least `quality.min_independent_sources_for_confirmed` independent sources including a `direct-user-statement` or `verified-fact`, and no unresolved contradicting evidence. | (not allowed) |
| `score_alignment` | Does it serve the product's vision and positioning? | Contradicts the vision or positioning (`misaligned`). | Tangential (`weak`). | Supports a stated goal indirectly (`partial`). | Directly serves a stated goal or the core value proposition (`strong`). | No vision or strategy documents are configured or found. |
| `score_market_expectation` | Does the target market expect it? | Not expected. | Niche or early emerging expectation. | Parity: commonly offered and increasingly expected. | Basic expectation or table stakes for the target segment. | The capability is `unclassified`. |
| `score_competitive_urgency` | Is competition making it urgent? | No competitor movement. | Some competitors offer it; no evidence users compare on it. | Direct competitors shipped it recently and users evidently compare or evaluate on it. | Evidence of users switching, churning or choosing a competitor over it. | Competitor states for the capability are not assessed. |
| `score_differentiation` | Could it set the product apart? | Parity only, no distinctive angle. | Small improvement over common solutions. | Distinctive approach for a segment that few competitors serve. | Solves a problem that competitors share as a weakness, in line with the positioning. | Competitor coverage is not assessed. |
| `score_business_value` | Effect on adoption, retention, revenue or cost? | No observable effect. | Plausible indirect effect, no supporting signal. | Evidenced effect on adoption or retention (adoption barrier, abandonment or switching statements). | Evidenced effect on revenue or on a business goal named in `product.business_model` (willingness-to-pay signals, first-party data). | No commercial evidence was looked for (perspective `business` not run or carried forward). |
| `score_risk_reduction` | Does addressing it remove a risk? | None. | Minor operational or quality risk. | Security, privacy, compliance, reliability or dependency risk with moderate exposure. | Risk with high exposure: data loss, regulatory breach, loss of trust, supply-chain compromise. | Risk exposure was not assessed (perspective `security` or `engineering` not run for this area). |

Derivation rules:

- `score_user_impact` and `score_severity` overlap on purpose: user impact rates how much the problem hurts the affected segment's job overall, severity the consequence per occurrence. Together they weight harm (5 of 17 default weight points). A team that wants harm counted once sets the `severity` weight to 0.
- `score_severity` mirrors the item's `severity`. Opportunities have no `severity` field; take the most severe `severity` of their linked `problems`. Severity anchors are in [`gap-analysis-methodology.md`](gap-analysis-methodology.md#5-severity).
- `score_alignment` on an opportunity mirrors `strategic_alignment` (`misaligned` 0, `weak` 1, `partial` 2, `strong` 3, `unknown` unknown). Gaps have no alignment field; judge against `product.vision_docs` and name the goal in the rationale line.
- `score_market_expectation` follows the linked capability's `class`: `potentially-unnecessary` 0; `niche`, `delighter`, early `emerging-expectation` 1; `parity`, `emerging-expectation` backed by an `established` market signal 2; `basic-expectation`, `table-stakes` 3. Class anchors: [`capability-taxonomy.md`](capability-taxonomy.md).
- `score_competitive_urgency` of 2 or 3 needs user evidence (comparisons, switching statements). A competitor merely having the capability scores at most 1.
- A score never rests on evidence the critical reviewer rejected, on duplicates of one origin (`origin_key`), or on marketing claims alone.
- **Early-stage products** (`product.stage: idea` or `mvp`): public samples are too small to show how often a problem occurs, so `score_recurrence` comes only from first-party data (interviews, support, analytics) and is otherwise `unknown`; market and competitive scores are scored as usual. Many items then end `unassessed` or `needs-validation`, which is the honest result; the work they call for is outcome framing and assumption tests ([`opportunity-management.md`](opportunity-management.md#11-early-stage-products)), not a gap backlog.

## 2. Weights

Weights live in the configuration under `prioritization.weights`, one integer 0 to 5 per criterion of the mean, named like the field without the `score_` prefix. `score_evidence` has no weight: it is never part of the mean (a configured `evidence` key is ignored and the run says so in the manifest's `## Weights`). Defaults:

| Weight key | Default | Weight key | Default |
|---|---|---|---|
| `user_impact` | 3 | `competitive_urgency` | 1 |
| `severity` | 2 | `differentiation` | 2 |
| `recurrence` | 2 | `business_value` | 2 |
| `alignment` | 3 | `risk_reduction` | 1 |
| `market_expectation` | 1 | | |

A missing key uses the default. A weight of `0` removes the criterion from the mean and from the count of scorable criteria (§3); it is still scored and shown. The run manifest's `## Weights` section lists the weights in effect when they differ from the defaults (else it says "defaults"); a weight change between runs is reported in the delta report as a cause of every priority change it produces.

## 3. Attractiveness band

Compute per item:

1. **Scorable criteria** `n` = the nine weighted criteria (all except `score_evidence`) with weight > 0 (9 with defaults). **Known criteria** `k` = scorable criteria whose score is not `unknown`.
2. **Weighted mean** `m` = sum(weight × score) / sum(weight), both sums over the known criteria only. Round to two decimals (half up).
3. **Band** from `m`, lower edge inclusive:

   | `m` | `attractiveness` |
   |---|---|
   | 2.50 to 3.00 | `very-high` |
   | 1.75 to 2.49 | `high` |
   | 1.00 to 1.74 | `medium` |
   | 0.00 to 0.99 | `low` |

4. **Completeness rule.** Let `full = ceil(0.6 × n)` and `partial = ceil(0.4 × n)` (6 and 4 with defaults).
   - `k ≥ full`: use the band.
   - `partial ≤ k < full`: use the band but cap it at `medium`, and cap the **priority confidence** (§4) at `low`.
   - `k < partial`: `attractiveness: unknown`.

The mean and `k` go into the rationale line as `scored k/n`; the mean itself never appears in a report.

## 4. Confidence beside the priority

The **priority confidence** shown next to a priority class is the item's `confidence` field (anchors in [`evidence-policy.md`](evidence-policy.md)), lowered to `low` when the completeness rule capped the band. It is written in the rationale line and the reports; it is not a frontmatter field, and the frontmatter `confidence` is never changed by scoring. Neither confidence nor `score_evidence` enters the weighted mean. Confidence acts in two visible places only: the decision table (§5, rows 3 and 6) and, when enabled, the RICE confidence factor (§7).

Not to be confused: the priority class `needs-validation` says "possibly important, not sure enough to act"; the delta class `requires-validation` ([`research-delta-methodology.md`](research-delta-methodology.md#1-delta-classes)) says "this run could not stand behind the entity as recorded". An item can have either without the other.

## 5. Priority class decision table

Assign `priority_class` to every gap and opportunity by the first row that matches, top to bottom. "Attractiveness ≥ medium" means `medium`, `high` or `very-high`; a condition on a score that is `unknown` does not match.

| # | Condition | `priority_class` |
|---|---|---|
| 1 | A recorded human decision (a `DEC` note with status `decided`) rejects the item, or the gap is `wont-address`, or the opportunity is `rejected`. | `rejected` |
| 2 | A recorded human decision defers the item, or the opportunity is `deferred`. | `deferred` |
| 3 | Gap with `severity: critical` and `confidence` `high` or `medium`. | `critical-gap` |
| 4 | `attractiveness: unknown`, unless the item is a gap with `severity: critical`. | `unassessed` |
| 5 | `score_alignment` = 0. | `low-priority` |
| 6 | Priority confidence `low` or `unknown`, and any of: attractiveness ≥ medium; `score_user_impact` ≥ 2; `severity` `high` or `critical` (for an opportunity, the most severe linked problem). | `needs-validation` |
| 7 | `score_market_expectation` ≥ 2, `score_competitive_urgency` ≥ 2, `score_user_impact` ≥ 2, `score_alignment` ≥ 2, attractiveness ≥ medium. | `competitive-necessity` |
| 8 | `score_differentiation` = 3, `score_alignment` ≥ 2, attractiveness ≥ medium. | `strategic-differentiator` |
| 9 | Attractiveness `very-high` or `high`, and `score_alignment` ≥ 2. | `high-priority` |
| 10 | Attractiveness ≥ medium. | `monitor` |
| 11 | Attractiveness `low`. | `low-priority` |

Meaning of each class for readers of the reports:

| Class | Meaning | Typical next step |
|---|---|---|
| `critical-gap` | Severe, credible harm to users now. | Recommendation with highest urgency. |
| `high-priority` | Valuable, aligned, well-evidenced. | Recommendation; backlog candidate if validated. |
| `competitive-necessity` | Users demonstrably compare or switch on it; not addressing it costs users. Requires user impact and at least partial strategic fit, so parity alone never qualifies ([`capability-taxonomy.md`](capability-taxonomy.md#6-parity-is-not-a-reason)). | Recommendation stating the user problem, not "match competitor X". |
| `strategic-differentiator` | A shared market weakness the product could own. | Opportunity with validation experiments. |
| `needs-validation` | Possibly important, but the KB is not sure enough. | Validation experiment or follow-up research; no backlog candidate yet. |
| `monitor` | Relevant, not actionable now (medium worth, weak or unknown fit, or timing unclear). | Revalidate next run; watch signals. |
| `low-priority` | Low worth, or misaligned with the strategy. | Keep in inventory; no recommendation. |
| `deferred` | A human decided "not now". | Revisit at the date or trigger in the decision. |
| `rejected` | A human decided "no". | None; reopen only with new evidence and a new decision. |
| `unassessed` | Too few criteria known to judge. | Name the missing criteria and the research that would fill them. |

Further rules:

- **Human-only classes.** `deferred` and `rejected` come only from a recorded human decision (see [`knowledge-management.md`](knowledge-management.md) §6). The lead may *recommend* rejection in a recommendation; the class changes only when the decision exists.
- **Closed items** (terminal status per knowledge-management §6) keep the `priority_class`, scores and attractiveness they had when they closed; they are not rescored. Rows 1 and 2 still apply when the closing was a human decision.
- **Reopened items** are rescored in the run that reopens them.
- **Recommendations** have no scores. A `REC` takes the highest class among the gaps and opportunities in its `addresses`, ranked in registry order (`critical-gap` highest, then `high-priority`, `competitive-necessity`, `strategic-differentiator`, `needs-validation`, `monitor`, `low-priority`); if it addresses none of these, `unassessed`. A decision on the REC itself applies rows 1 and 2.
- **Strategic overrides are not the lead's to make.** When evidence argues for a class the table does not give (for example a misaligned item with very high user demand), keep the table's class and raise the tension as a question for the product owner.
- **Proposed decision (mechanical trigger).** Every open gap or opportunity with `score_user_impact` ≥ 2, `score_recurrence` ≥ 2 and `score_alignment` ≤ 1 gets a `DEC` note with `status: proposed` (unless an open proposed or decided `DEC` already covers it): the question for the product owner in one sentence ("Serve <need> despite <vision statement>?"), the evidence on both sides, `decided_by: unknown`, `decided_on: unknown`, `decision_source: proposed by <RUN>`, the item in `related`. The executive summary lists it under "Decisions needed from the product owner"; the quality report shows how many runs each proposed `DEC` has been open ([`continuous-discovery.md`](continuous-discovery.md#4-recording-human-decisions)). A proposed `DEC` changes no status and no class.

## 6. Rationale line

Every scored item carries, in its body section `## Priority rationale`, one rationale line in this form:

```
- Priority: high-priority · attractiveness high · confidence medium · scored 8/9 · evidence 3 · effort unknown. Decisive: user_impact 3 and recurrence 2 from four independent reports ([[EV-0021]], [[EV-0034]]); alignment 3 (vision goal "planning without spreadsheets").
```

Required parts: class, attractiveness, priority confidence, `scored k/n`, `evidence` (the `score_evidence` value), effort, and the two or three criteria that decided the row of §5 with their evidence. For `unassessed`, name the missing criteria; for `needs-validation`, name what must be validated. The rationale line is QG-13's object of review ([`quality-gates.md`](quality-gates.md)).

## 7. Effort, RICE and WSJF

- **`effort`** (`xs` to `xl`, optional on gaps and opportunities) is set only from an engineering estimate recorded with its source (a person, an estimate in the product's backlog, or an `engineering` perspective assessment that names its basis). Otherwise `unknown`. Effort never changes attractiveness or the priority class; reports show it next to them so the reader can weigh value against cost.
- **RICE** runs only when `prioritization.use_rice: true` *and* the item has `reach` backed by evidence (first-party analytics or user counts for a stated period) *and* an engineering effort estimate in person-weeks or person-months. Inputs: Reach from `reach`; Impact from `score_user_impact` (3 → 3, 2 → 2, 1 → 1, 0 → 0.25); Confidence from `prioritization.confidence_factors` keyed by the item's `confidence` (defaults `high: 1.0`, `medium: 0.8`, `low: 0.5`; `unknown` excludes the item); Effort from the estimate. Items missing any input are listed as "RICE not computable" with the missing input.
- **WSJF** runs only when `prioritization.use_wsjf: true` and the team has supplied relative job-size estimates. Cost of delay = user/business value (`score_user_impact` + `score_business_value`) + time criticality (`score_competitive_urgency`) + risk reduction/opportunity enablement (`score_risk_reduction`); divided by the supplied job size. Unknown components exclude the item.
- RICE and WSJF results are shown in the backlog report as a **rank order** with their inputs, never as decimals, and never replace the priority class. `confidence_factors` has no other use.

## 8. Priority changes between runs

When an item's `priority_class` or `attractiveness` differs from the previous snapshot (columns Priority in `SNAP-<RUN>`), the run must explain it:

1. Append to the `## Priority rationale` section a change line: `- Change since [[RUN-<previous>]]: <old class> → <new class>; <criterion> <old>→<new> (<cause>: <evidence>); ...`.
2. Name every score that changed with old and new value. Old scores come from the previous History line or the note's version history; the History line of each run therefore records changed scores as `score_<name> <old>→<new>`.
3. Name the cause per changed score as `external` (market, competitor or user evidence) or `internal` (product baseline changed), per [`research-delta-methodology.md`](research-delta-methodology.md#5-cause-attribution). A change of weights in the configuration or of the decision table is cause `method` and is reported once for all affected items.
4. The delta report lists every priority change in its own section (see the delta methodology). A priority change with no explained cause fails QG-13.

## 9. Worked example (fictional)

Tallyboard, a fictional team task-board app, `product.stage: growth`, default weights, `research.time_window_days: 30`. Gap `GAP-0012` "No recurring tasks" (`gap_type: functional`, linked problem `UP-0007` "Team leads re-create the same weekly tasks by hand").

**Previous run `RUN-20261104-01`.** One community thread on `forum.example.com`, reposted once (one `origin_key`); 22 relevant items reviewed for the area in the frequency window, so `UP-0007` is `isolated` (*n* = 1, share 5 %); severity `medium`; no vision goal checked yet besides the README; business evidence not looked for.

| Criterion | Weight | Score |
|---|---|---|
| user_impact | 3 | 2 |
| severity | 2 | 1 (`severity: medium` then) |
| recurrence | 2 | 0 (`isolated`, 22 relevant items reviewed) |
| alignment | 3 | 3 |
| market_expectation | 1 | unknown |
| competitive_urgency | 1 | 1 |
| differentiation | 2 | 1 |
| business_value | 2 | unknown |
| risk_reduction | 1 | unknown |
| evidence (not weighted) | – | 1 (one origin) |

`k = 6 ≥ 6`; `m` = (6+2+0+9+1+2)/13 = 1.54 → `medium`. Confidence `low` (one origin). Rows 1 to 5 do not match; row 6 matches (confidence low, attractiveness medium) → `needs-validation`.

**This run `RUN-20261211-01`.** Five new independent reports published in the frequency window (two support threads, one issue, one review on `reviews.example.com`, one interview note), 30 relevant items reviewed: `UP-0007` is now `recurring` (*n* = 5 from three channels, share 17 %). Severity reassessed to `high` (one support statement of an abandoned trial), capability classified `parity` backed by an established signal, business value evidenced by the abandoned trial. Six independent origins from five source types without contradiction: confidence `high` for `UP-0007` and the gap.

| Criterion | Score now | Change |
|---|---|---|
| user_impact | 3 | 2→3 external |
| severity | 2 | 1→2 external |
| recurrence | 2 | 0→2 external (`UP-0007` now `recurring`) |
| alignment | 3 | – |
| market_expectation | 2 | unknown→2 external |
| competitive_urgency | 1 | – |
| differentiation | 1 | – |
| business_value | 2 | unknown→2 external |
| risk_reduction | unknown | – |
| evidence (not weighted) | 3 | 1→3 external (six origins incl. an interview, above `min_independent_sources_for_confirmed`, default 2) |

`k = 8`; `m` = (9+4+4+9+2+1+2+4)/16 = 2.19 → `high`. Confidence `high`. Rows 1 to 6 do not match; row 7 fails on competitive urgency 1, row 8 on differentiation 1; row 9 matches → `high-priority`. Effort `unknown` (no engineering estimate). The proposed-decision trigger (§5) does not fire: alignment is 3.

Rationale line:

```
- Priority: high-priority · attractiveness high · confidence high · scored 8/9 · evidence 3 · effort unknown. Decisive: user_impact 3 and recurrence 2 from five new independent reports ([[EV-0040]], [[EV-0041]], [[EV-0043]], [[EV-0045]], [[EV-0046]]); alignment 3 (vision goal "plan the week in one place").
- Change since [[RUN-20261104-01]]: needs-validation → high-priority; user_impact 2→3, severity 1→2, recurrence 0→2, evidence 1→3, market_expectation unknown→2, business_value unknown→2 (all external: new independent user evidence); confidence low→high.
```

The gap's `delta` for this run is `strengthened` with cause `external` (see the delta methodology).
