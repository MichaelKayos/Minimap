---
id: <item-slug>-tree
type: opportunity-tree
title: "Opportunity tree: <item title>"
status: draft
iteration: ITER-01
outcome: <desired outcome in one line, observable and not a feature>
tags: []
---

# Opportunity tree: <item title>

<!-- Method: references/discovery-methods.md section 3. The nested list is the source of truth; the Mermaid graph is optional and repeats it.
Definition rule for the validator: an opportunity is defined where its ID O-nn is the first token of a list item or a heading. Define each O-nn once; refer to it elsewhere in running text.
Under each targeted opportunity: the epic's solution marked "(proposed by the item)", at least one alternative, and the baseline (do nothing / current workaround) with its evidenced cost. The baseline is the comparator, never a contender; the leading-candidate rule is in references/discovery-methods.md section 3. Experiments EXP-nn hang under the candidate whose riskiest assumption they test, with method and A-nn. A candidate serving several opportunities appears under each. Every claim is tagged and cites evidence (E-nnn) or is [hypothesis] or [unknown]. -->

## Outcome

<desired outcome, repeated from the frontmatter, with how it would be observed> [hypothesis]

## Tree

- O-01 <opportunity in the user's words: a need, pain or desire> [signal] (E-001) — frequency: <class from discovery-methods.md section 9>
  - Candidate: <the epic's solution> (proposed by the item)
    - [EXP-01](experiments/EXP-01.md) <method> (A-01)
  - Candidate: <alternative: different solution, narrower variant, official workaround, integration> — prior art (E-002)
    - [EXP-02](experiments/EXP-02.md) <method> (A-02)
  - Baseline (comparator): <current workaround> — cost: <time, errors, lost or late work> (E-nnn) or [unknown]
- O-02 <second opportunity> [hypothesis] — frequency: unknown
  - Candidate: <the epic's solution> (proposed by the item)
  - Baseline (comparator): <current workaround> — cost: [unknown]

## Comparison

<!-- Per candidate: outcomes served, what it improves against the baseline's evidenced cost, riskiest assumption, prior-art evidence, effort as a size xs to xl with its basis, or unknown (references/scoping-and-stories.md section 2). Then one line naming the leading candidate, or "No candidate leads" with the reason. -->

| Candidate | Opportunities served | Against the baseline | Riskiest assumption | Prior art | Effort (size, basis) |
|---|---|---|---|---|---|
| <epic's solution> | O-01, O-02 | <removes or reduces which cited cost, or [unknown]> | A-01 | (E-nnn) | unknown |

- Leading candidate: <candidate, or "none: the workaround's cost is [unknown]">

## Graph

<!-- Optional. Keep it in step with the list above. -->

```mermaid
graph TD
  OUT["Outcome: <outcome>"]
  OUT --> O01["O-01 <opportunity>"]
  OUT --> O02["O-02 <opportunity>"]
  O01 --> S01["<epic's solution> (proposed by the item)"]
  O01 --> S02["<alternative>"]
  O01 -.-> B01["baseline (comparator): <workaround>"]
  S01 --> X01["EXP-01"]
  S02 --> X02["EXP-02"]
```
