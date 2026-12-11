---
id: EXP-01
type: experiment
title: <what the experiment finds out>
status: proposed
assumptions:
  - A-01
assumption_kind: desirability
method: interview
success_criterion: <measurable threshold fixed before running, e.g. 5 of 8 interviewed team leads describe the problem unprompted>
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-01: <title>

<!-- Method choice and design rules: references/discovery-methods.md section 6. One assumption_kind per experiment: all listed assumptions share it, and so does every part of the criterion; split an experiment that would test two kinds. Everything except Result is written before the experiment runs. File name equals the id (EXP-nn.md). After it ran: set status concluded, the result and the outcome in the frontmatter, and the result as new evidence in the register; the outcome rule is references/discovery-methods.md section 7. -->

## Assumptions tested

- A-01 [hypothesis] <assumption as stated in the dossier> — importance high, evidence level none

## Method

<method and how it is run, step by step>

## Success criterion

- Success: <the criterion from the frontmatter, fixed before running>
- Failure: <the result that contradicts the assumption>
- Inconclusive: <results between success and failure, and conditions that void the run, e.g. fewer sessions held than planned>

## Sample

<who or what is sampled, how many, how recruited or selected and by whom> or [unknown]
<!-- A sample recruited by a stakeholder, a prototype or stated preference caps the result's findings at medium unless replicated (references/evidence-policy.md section 3); name the replication that would lift the cap. -->

## Timeline

<duration and earliest start; effort only from evidence or unknown>

## Result

<!-- Empty until concluded. Set outcome in the frontmatter and here: supported (criterion met), contradicted (failure condition holds), inconclusive (the band between success and failure, or an ambiguous or voided run), not-run (cancelled). Then the observed result against the criterion, with evidence (E-nnn). -->

Not run yet.

## Ethical check

<!-- Required for fake-door, wizard-of-oz and a-b-test: how users are informed, what data is collected. Otherwise "Not needed." -->

Not needed.

## Decision impact

- If the criterion is met: <effect on the recommendation and the scope>
- If it fails: <effect, e.g. reshape towards O-02 or stop>
- If it is inconclusive: <what would be rerun, or what the decision does without it>
