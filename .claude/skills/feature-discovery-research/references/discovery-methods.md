# Discovery methods

Owner of: framing an epic, JTBD formats, problem and opportunity statements, the Opportunity Solution Tree for one item and its leading candidate, assumption mapping, choosing experiments, reading experiment results back, contradictory feedback and problem frequency classes. Tags and evidence rules: [`evidence-policy.md`](evidence-policy.md). Slicing and story format: [`scoping-and-stories.md`](scoping-and-stories.md). File layouts: [`../templates/opportunity-tree.md`](../templates/opportunity-tree.md), [`../templates/experiment.md`](../templates/experiment.md); fields: [`../schemas/registry.json`](../schemas/registry.json).

Consult it in SOP step 5 (framing), step 8–9 (frequency, contradictions), step 11 (tree, assumptions, experiments) and in a `follow-up` iteration (results).

## 1. Framing the epic (step 5)

The epic as written mixes a problem, a group of users, an expected effect and a solution. Pull them apart before any research is dispatched.

| Part | Question | Write as |
|---|---|---|
| Problem hypothesis | What goes wrong today, for whom, in which situation? | One sentence, `[hypothesis]`, no solution words. |
| Target users | Who has the problem? Name segments by situation and job, not by persona name. | A list of segments, each `[hypothesis]` until evidenced. |
| Desired outcome | What changes for users or the business when the problem is solved? | A measurable direction ("fewer lost edits during travel"), no invented numbers. |
| Solution candidate | What the epic proposes. | Quoted from the intake, labeled "proposed by the item", one candidate among others. |

Then list the assumptions behind each part as `A-nn` (§5) and derive research questions per dispatched perspective from them.

Done when: none of the four parts contains words from another (problem has no solution feature, solution is not called "the requirement"), every part has at least one assumption, and the epic's solution is recorded only as a candidate (QG-05).

Check for solution-shaped problems: "Users need offline mode" is a solution. Ask "so that what?" until a situation and consequence appears: "Users who work without connectivity cannot view or update their board and lose track of work."

## 2. Jobs to be done and problem statements

**Job statement:** `When <situation>, I want to <motivation>, so I can <expected outcome>.` Situation-based, solution-free, from the user's point of view.

**Desired outcome statements** (to judge solutions against): `<Minimize|Increase> the <time|likelihood|number> of <object> <context>`, e.g. "Minimize the time to update a card's status while away from the network." They are measurable directions, not targets.

**Problem statement:** `<Segment> struggles to <job> when <situation> because <cause>, which leads to <consequence>.` Each part carries a tag and citations; the cause is often `[inference]` or `[hypothesis]`.

**User story vs opportunity statement:** a user story (`As a … I want … so that …`) describes a solution increment and belongs to [`scoping-and-stories.md`](scoping-and-stories.md). An opportunity statement describes an unmet need, pain or desire in the user's terms and leaves the solution open: "I can't see my board when the train goes through tunnels." Opportunities go into the tree; stories only come after a solution candidate was chosen.

## 3. Opportunity Solution Tree for one item (step 11)

Layout in [`../templates/opportunity-tree.md`](../templates/opportunity-tree.md); frontmatter `outcome` holds the desired outcome.

1. **Outcome** (root): the desired outcome from framing; one per tree.
2. **Opportunities** `O-nn`: needs, pains and desires from findings, each with tag, citations and frequency class (§8). Group child opportunities under broader parents when they share a job. An opportunity without evidence stays in the tree as `[hypothesis]`.
3. **Solution candidates** under each opportunity, at least two where the opportunity is a target: the epic's solution and at least one alternative (a different solution, a narrower variant, a workaround made official, a partner integration). Each candidate names the opportunities it serves and its prior art from the `solutions` perspective.
   Beside them, the **baseline**: do nothing, the current workaround, with its evidenced cost (time, errors, lost or late work, cited). The baseline is the comparator every candidate is measured against, not a contender: it never leads.
4. **Experiments** `EXP-nn` under the candidates whose riskiest assumptions they test (§6).

Done when: every opportunity links to findings or is `[hypothesis]`; the epic's solution appears as one candidate, not as the root or an opportunity; each targeted opportunity has at least one alternative plus the baseline; every experiment hangs under a candidate and names its `A-nn`.

Comparing candidates: for each, state which desired outcomes it serves, what it improves against the baseline, the riskiest assumption, the prior-art evidence and the effort as a size with its basis (`unknown` without evidence; rules in [`scoping-and-stories.md`](scoping-and-stories.md#2-story-proposal-format)).

**Leading candidate.** A candidate leads when all of these hold, and among several the one that serves the most-evidenced opportunity with the fewest untested high-importance assumptions leads:

- it beats the baseline on the evidenced cost of the current workaround: the cost is cited (not `[unknown]`), and the candidate removes or reduces it for the targeted segment;
- it serves a targeted opportunity backed by findings, not only a `[hypothesis]` one.

When the workaround's cost is `[unknown]`, or no candidate removes it, **no candidate leads**: say so in the tree's comparison and in the dossier; the decision then has no leading candidate ([`decision-framework.md` §3](decision-framework.md#3-decision-table)). The epic's solution gets no preference for being in the epic.

## 4. Assumption kinds

| `assumption_kind` | Question | Example from TB-200 "Recurring cards" (§10) |
|---|---|---|
| `desirability` | Do users want this, and does it solve their problem? | Account leads would rather have routine cards appear on their own than copy a template column. |
| `viability` | Does it work for the business (pricing, support cost, strategy, legal)? | Recurring cards can be part of every plan without raising support load. |
| `feasibility` | Can we build and run it with our technology and team? | Cards can be created on a schedule by the existing job scheduler. |
| `usability` | Can users understand and use it? | Users can set a repeat rule and predict when the next card appears. |
| `ethical` | Could it harm users, third parties or trust (privacy, security, fairness, misuse)? | Cards created automatically never assign work to people who left the board. |

## 5. Assumption mapping

Every assumption goes into the dossier's assumptions table:

| ID | Statement | Kind | Importance | Evidence level | Test |
|---|---|---|---|---|---|
| A-01 | `[hypothesis]` … | `desirability` | high / medium / low | strong / some / none | EXP-nn, finding, or `none` with reason |

- **Importance**: `high` when the recommendation or the first slice fails if the assumption is false; `medium` when it changes scope or priority; `low` when it changes details.
- **Evidence level**: `strong` when a confirmed finding of `high` confidence supports it ([`evidence-policy.md`](evidence-policy.md#3-confidence-anchors)); `some` when cited evidence exists but the finding is `medium` or `low` or not confirmed; `none` when nothing supports it or the finding is `[unknown]`.
- **Evidence against** the assumption: first apply the segment split of §8. When the evidence for and against comes from different segments, split the assumption into one per segment (the existing `A-nn` keeps the segment it was written for, the other gets the next free ID), each rated on its own evidence. When it does not split, the evidence level is `none` and the statement column names the contradicting finding until the contradiction is resolved. Contradiction is never averaged into `some`.
- **Riskiest assumptions**: importance `high` and evidence level `none` or `some`. Each gets an experiment (QG-08). Sort them first in the table. The single riskiest value assumption (desirability or viability) is tested before a first slice is built, and the slice rests on it once supported ([`scoping-and-stories.md`](scoping-and-stories.md#1-slicing), [`decision-framework.md` §2](decision-framework.md#2-inputs)).
- `medium` importance with `none` evidence: an experiment if cheap, otherwise an open question.
- Assumptions with `strong` evidence stay in the table with their findings as test.

## 6. Choosing experiments

Rule: **the cheapest test that can falsify the assumption with enough confidence for the decision at hand.** Start with evidence that already exists (desk research, data), then talk to users, then build something.

| `experiment_method` | Tests mainly | Cheap when | Limits |
|---|---|---|---|
| `desk-research` | any kind; first step when a perspective left gaps | The answer may already be public or internal. | Only finds what exists; cannot test new demand. |
| `data-analysis` | desirability (behavior), viability | Analytics or support data are available. | Shows what, not why; instrumentation gaps. |
| `interview` | desirability, usability (context), ethical | 5–8 users of one segment can be reached. | Small sample; ask about past behavior, not future intent. |
| `survey` | desirability (prevalence), viability (willingness) | A reachable population exists and interviews already defined the questions. | Stated preference; sampling bias. |
| `fake-door` | desirability (demand) | A visible entry point can be added and measured. | Must be honest to users afterward; ethical review; measures interest, not value. |
| `concierge` | desirability, viability (value delivered manually) | A few users can be served by hand. | Does not scale; tests value, not feasibility. |
| `wizard-of-oz` | desirability, usability | The user-facing part can be simulated while a human does the work behind it. | Hides feasibility; needs disclosure where users would object. |
| `prototype-test` | usability, desirability | A clickable prototype answers the question. | Tests understanding, not real use. |
| `spike` | feasibility | A time-boxed technical trial can answer the question. | Answers one technical question; not production quality. |
| `a-b-test` | desirability, usability, viability (effect size) | Enough traffic and a shippable variant exist. | Needs a built variant and sample size; late and expensive in discovery. |
| `other` | anything the methods above do not fit | — | Describe the method in the experiment body. |

Every experiment note ([`../templates/experiment.md`](../templates/experiment.md)) states before it runs:

- the assumptions it tests (`assumptions`, one `assumption_kind` per experiment). Split an experiment that would test two kinds, including one whose criterion has parts of two kinds: "participants find the feature without help" is usability, "participants describe a recent need for it" is desirability, so they are two experiments (they may share sessions, but each has its own criterion and result);
- `success_criterion`: a concrete, observable threshold written **before** running ("at least 5 of 8 interviewed account leads describe re-creating a routine card by hand in the last four weeks"). No criterion, no experiment. Next to it, also before running: what counts as **failure** and what counts as **inconclusive** (e.g. fewer than 6 sessions held, or the result within one participant of the threshold);
- the sample or scope and its limits (who, how many, how chosen and **by whom**, time box); a sample recruited by a stakeholder caps the result's findings ([`evidence-policy.md` §3](evidence-policy.md#3-confidence-anchors));
- what the result would change: which decision, which slice, which assumption;
- the ethical check for `fake-door`, `wizard-of-oz` and `a-b-test`: how users are informed, what data is collected.

Experiments are proposals: `status: proposed`, `requires_po_review: true`. This skill does not run them; their results enter a later `follow-up` iteration (§7). Desk research the perspectives already did in this iteration is research, not an experiment.

## 7. Reading results back (follow-up iteration)

1. Read every experiment with `status: concluded` (or results provided by the user) since the last iteration. The lead mints their evidence in SOP step 3 ([`research-sop.md`](research-sop.md#step-3-load-previous-state)).
2. Capture the result as evidence blocks: the observed outcome verbatim or as measured, `evidence_class: research-observation` for measured or observed outcomes (the tally against the criterion is one block) and `direct-user-statement` for what participants said (one block per participant, each its own origin, all in one channel, see [`evidence-policy.md` §2](evidence-policy.md#2-statement-tags)), `source_type` of the medium (`interview`, `survey`, `analytics`, `product-inspection`, `source-code` for a spike), cited by the location the user gave.
3. Compare with the `success_criterion` as written and set the experiment's outcome. This is the one rule for every result:

   | Outcome | When | Assumption |
   |---|---|---|
   | `supported` | The criterion is met. | Evidence level rises: `strong` only when the finding from the result is `high` (replicated, not capped by [`evidence-policy.md` §3](evidence-policy.md#3-confidence-anchors)); otherwise `some`, marked "criterion met (EXP-nn)". Either way it counts as supported in the decision ([`decision-framework.md` §2](decision-framework.md#2-inputs)). |
   | `contradicted` | The criterion's failure condition holds. | Contradicted for the sampled segment: evidence level `none`, the statement column names the finding. Then apply the segment split of §5 and §8: when other evidence supports the assumption for another segment, split it. Re-evaluate every candidate that rests on it. |
   | `inconclusive` | The inconclusive condition holds, or the result falls between met and failure. | Evidence level unchanged; the note says why. A rerun with a larger or better sample is a new experiment. |
   | `not-run` | Cancelled or expired before a result. | Unchanged; the assumption stays open. |

4. Never change a success criterion after the result is known. A better criterion becomes a new experiment.
5. Fill `result`, the outcome and `evidence` in the experiment note; mint a finding for the result (cited by the reviewer as `F-nnn (EXP-nn)`, [`research-record.md` §7](research-record.md#7-staging-file)); update the tree, the assumptions table, the recommendation and `## Changes since previous iteration`.

## 8. Contradictory feedback

When evidence disagrees (some users want X, others reject it; a vendor claims a capability, reviews deny it):

1. **Split by segment**: check whether the statements come from different segments, plans, platforms, team sizes or usage contexts. If so, record two findings, one per segment, possibly two opportunities, and split the assumption they bear on (§5).
2. **Check context and time**: older statements may predate a release; a statement about a different workflow may not apply.
3. **Check independence and rank**: duplicates count once ([`evidence-policy.md`](evidence-policy.md#4-independence)); on capability claims the source with the lower rank number wins ([`source-evaluation.md`](source-evaluation.md#ranking)).
4. **Keep both** when unresolved: the dossier's contradictions section records both sides with citations, the competing explanations, and the open question or experiment that would decide. Never average or drop the inconvenient side.

## 9. Frequency classes for problems

Frequency is relative to what was searched, never an absolute prevalence claim. Count independent origins ([`evidence-policy.md`](evidence-policy.md#4-independence)) and the channels searched (one channel = one source type at one place, e.g. the support desk, the community forum, a competitor's forum).

| Class | Criterion |
|---|---|
| `isolated` | One independent origin. |
| `occasional` | Two or more independent origins, but below `quality.min_independent_sources_for_confirmed` or all in one channel. |
| `recurring` | Confirmed (at least `quality.min_independent_sources_for_confirmed` independent origins) and found in at least two channels. |
| `pervasive` | Recurring, found in more than half of the channels searched and in more than one segment; or measured in analytics or a survey as affecting a large share of the observed users. |

Always state the class with its basis: "recurring (9 origins in 3 of 5 channels searched)". `isolated` is not "rare": it is what this search found. The participants of one experiment or interview round are separate origins in one channel: eight interviewees alone make at most `occasional`, however many describe the problem.

## 10. Worked example: TB-200 "Recurring cards"

A separate fictional item of Tallyboard, with its own IDs; the worked example item under [`../examples/`](../examples/) is a different epic. The epic reads: "Add recurring cards: any card can repeat daily, weekly or monthly."

**Framing**

- Problem hypothesis `[hypothesis]`: people who run routine work on a board re-create the same cards by hand each period and sometimes miss one, so routine work slips.
- Target users `[hypothesis]`: agency account leads with recurring client deliverables; small product teams with routine operations tasks.
- Desired outcome: fewer missed or late routine tasks; less time spent re-creating cards.
- Solution candidate (proposed by the item): a repeat rule on any card.

**Job statement**: When a new week starts, I want my routine tasks to be on the board already, so I can plan the week without rebuilding the list from memory.

**Findings feeding the tree** (abbreviated): account leads duplicate last week's column and fix the dates by hand `[signal]` (E-004, E-006, E-009), frequency `recurring (3 origins in 2 of 4 channels searched)`; one of them says it takes "twenty minutes every Monday" `[user-statement]` (E-006), the only cited workaround cost; one product-team lead asks for daily repeats `[user-statement]` (E-011), `isolated`; two competitors document recurring tasks `[fact]` about the vendors' claims (E-013, E-014), capability itself `[unknown]`; the product owner says "all our agencies want this" `[hypothesis]` (E-002, `internal-doc`, not problem evidence, [`evidence-policy.md` §4a](evidence-policy.md#4a-stakeholder-statements)).

**Tree**

```
Outcome: fewer missed or late routine tasks
├─ O-01 I rebuild the same cards every week [signal] (E-004, E-006, E-009)
│   ├─ Candidate: repeat rule on any card (proposed by the item)
│   │   └─ EXP-01 interview, desirability (A-01)
│   ├─ Candidate: board template with a "create this week's cards" action
│   │   └─ EXP-02 prototype-test, usability (A-03)
│   └─ Baseline (comparator): duplicate the template column by hand, ~20 min a week [user-statement] (E-006)
└─ O-02 I forget a routine task until it is late [user-statement] (E-011)
    ├─ Candidate: repeat rule on any card (proposed by the item)
    ├─ Candidate: reminders on a checklist card
    └─ Baseline (comparator): personal calendar reminders, cost [unknown]
```

Both candidates under O-01 remove the cited Monday work, so either can lead there; under O-02 the workaround's cost is `[unknown]`, so no candidate leads (§3). A scheduler spike for A-02 hangs under the repeat rule once the tree is extended (EXP-03, not shown).

**Assumptions**

| ID | Statement | Kind | Importance | Evidence level | Test |
|---|---|---|---|---|---|
| A-01 | `[hypothesis]` Account leads would rather have routine cards appear on their own than copy a template column. | desirability | high | some (E-004, E-006, E-009) | EXP-01 |
| A-02 | `[hypothesis]` Cards can be created on a schedule by the existing job scheduler. | feasibility | high | none | EXP-03 (spike) |
| A-03 | `[hypothesis]` Users can set a repeat rule and predict when the next card appears. | usability | medium | none | EXP-02 |
| A-04 | `[hypothesis]` Automatically created cards never assign work to people who left the board. | ethical | high | none | EXP-04 (desk-research on assignment rules) |

**Experiment EXP-01** (`interview`, `desirability`, tests A-01). Written first: success "at least 5 of 8 account leads describe re-creating a routine card by hand in the last four weeks, unprompted"; failure "3 or fewer"; inconclusive "4, or fewer than 6 interviews held". Sample: 8 account leads from agency customers, recruited by the product owner; limits: one segment, one channel, stakeholder-recruited. EXP-02 tests understanding of the template action on a clickable prototype with its own criterion; it does not also ask about need, which is EXP-01's kind.

**Follow-up (ITER-02)**: the product owner supplies interview notes: 6 of 8 describe such a case, 4 of them weekly. The lead mints the result blocks in step 3: E-021 to E-026, one per interviewee who described it (`interview`, `direct-user-statement`, each its own origin, one channel), and E-027, the tally against the criterion (`research-observation`). Outcome `supported`. The finding is capped at `medium` (PO-recruited sample, not replicated), so A-01 stays at evidence level `some`, now "criterion met (EXP-01)", which counts as supported in the decision. Frequency for O-01 stays `recurring` because of the two earlier channels, not because of the six interviews. A `data-analysis` of how many boards duplicate a column every week (EXP-05) would replicate the result in a second channel and lift the cap; until then a `go` on this evidence carries at most confidence `medium` ([`decision-framework.md` §4](decision-framework.md#4-confidence-of-the-recommendation)).
