---
id: <item-slug>-dossier
type: dossier
title: "Research dossier: <item title>"
status: draft
item_ref: <tracker key or repo-relative path of the item file, as the adapter reads it>
item_title: <item title as in the tracker>
tracker: markdown-file
iteration: ITER-01
mode: standard
researched_on: 2026-01-31
product: <product name>
repository_commit: unknown
recommendation: pending
confidence: unknown
writeback: off
requires_po_review: true
previous_iteration: none
tags: []
---

# <item title>

<!-- Fill every section. A section with nothing to report says so in one line ("Not run in quick mode.", "None found."). Every claim carries one statement tag and cites evidence as (E-nnn); what cannot be backed is [unknown]. Tags and confidence: references/evidence-policy.md. IDs: references/research-record.md. Keep sub-items as bullets or ### headings, never extra ## headings. -->

## Summary

- Recommendation: <go | reshape | park | stop | research-more> — confidence <high | medium | low>
- Why: <one paragraph: the problem as evidenced, the decisive findings (F-nnn), the riskiest open assumption (A-nn)>

## The item as written

<!-- Verbatim text of the epic from intake.md, inside the fence, so IDs in it are not read as citations. Use the same fence as the intake: one backtick longer than the longest run of backticks in the text, at least three (references/tracker-adapters.md section 1). -->

```text
<epic text verbatim>
```

## Framing

- Problem hypothesis: [hypothesis] <who has which problem in which situation>
- Target users: [hypothesis] <segments>
- Desired outcome: [hypothesis] <observable change for users or the business>
- Proposed solution (candidate, from the epic): <the epic's solution, treated as one candidate among others>
- Already covered: <part of the item the product already has, with release status and evidence, or "Nothing found.">
- Research questions:
  - Q-problem-01: <question answerable by evidence> (A-01)
  - Q-product-fit-01: <question> (A-02)

## Product context

- Repository: <url or path>, branch <branch>, commit <full or short hash> [fact]
- Related capabilities (release status from enum release_status, references/research-record.md section 4a):

| Capability | Release status | Basis | Evidence |
|---|---|---|---|
| <capability> | <released, implemented-unreleased, in-development, planned, not-present or unknown> | <repo:path@commit, release note, PR> | [fact] (E-nnn) |

- Related backlog items: <refs and one line each>
- Existing research: <paths or links read as sources, or "None found.">

## Users and problem

- Jobs to be done: <When ..., I want to ..., so I can ...> [user-statement] (E-nnn)
- Segments: <segment and what sets it apart> [signal] (E-nnn)
- Pains: <pain> [observation] (E-nnn)
- Workarounds today: <workaround> [observation] (E-nnn)
- Frequency and severity: <how often, how bad> or [unknown]

## Prior art and alternatives

<!-- One row per solution: competitor, analogous product or manual workflow. Capability state from enum capability_state (references/research-record.md section 4a), always with evidence and its as-of date. -->

| Alternative | How it solves the problem | Capability state | As of | Evidence |
|---|---|---|---|---|
| <product or workflow> | <approach> | <available, partially-available, planned, not-available or unknown> | <YYYY-MM-DD> | [fact] (E-nnn) |

## Market and trends

<!-- Only when the market perspective ran; otherwise "Not run in <mode> mode." -->

- <trend or signal> [signal] (E-nnn)

## Product fit

- Vision and strategy fit: <how the item serves the stated vision> [inference] (E-nnn)
- Overlaps: <existing or planned capabilities it overlaps> [fact] (E-nnn)
- Dependencies: <items or capabilities it needs first>

## Feasibility

- Architecture impact: <components touched and how> [inference] (E-nnn)
- Effort: <size xs | s | m | l | xl, or unknown> — basis: <comparable change repo:path@commit, spike result or published reference; or the information missing> (size rules: references/scoping-and-stories.md section 2)
- Technical risks: <risk> [hypothesis]
- Quality characteristics affected (ISO/IEC 25010:2023): <one or more of functional suitability, performance efficiency, compatibility, interaction capability, reliability, security, maintainability, flexibility, safety; each with how it is affected>

## UX and workflow

- Current workflow: <steps users take today> [observation] (E-nnn)
- Proposed workflow change: <what changes for the user> [hypothesis]
- Usability concerns: <concern> [inference]

## Risks

- Security: <risk or "None identified."> 
- Privacy: <risk>
- Trust and AI control: <where relevant>
- Legal and compliance: <risk>
- Adoption: <risk> [hypothesis]

## Value and metrics

- User value: <value> [inference] (E-nnn)
- Business value: <value> [inference] (E-nnn)
- Success metrics: <metric and how it is measured; threshold only from evidence, else "threshold: open decision for the product owner before build"; no invented baselines or targets>
- Leading indicators: <indicator>

## Findings

<!-- One bullet per finding, the stable ID as its first token: F-nnn [tag] statement (E-nnn). A withdrawn finding keeps its ID and says "withdrawn". -->

- F-001 [fact] <finding> (E-001)

## Contradictions and competing explanations

- <F-nnn vs F-nnn: what conflicts> — resolution: <resolved how, competing explanation, or open question>

## Assumptions

<!-- One row per assumption, the stable ID in the first cell. Riskiest = importance high and evidence none or some; each needs an experiment. -->

| ID | Statement | Kind | Importance | Evidence level | Test |
|---|---|---|---|---|---|
| A-01 | [hypothesis] <assumption> | desirability | high | none | EXP-01 |

## Opportunity tree

- Tree: [opportunity-tree.md](opportunity-tree.md)
- Summary: <outcome, the top opportunities by evidence, where the epic's solution sits>

## Proposed scope

- First slice: <what and why> [recommendation]
- Later: <what and why>
- Out: <what and why>

## Story proposals

<!-- Links only; the proposals live in stories/. All require product-owner review. -->

- [STORY-01](stories/STORY-01.md) <title>

## Recommendation

- Decision: <go | reshape | park | stop | research-more> [recommendation]
- Decision row: <row number of the decision table that fired, with its inputs (references/decision-framework.md section 3)>
- Confidence: <high | medium | low; name the input that caps it>
- Reasons: <reason> (F-nnn)
- Would change if: <condition, e.g. EXP-01 fails its success criterion>
- Reshape proposal: <only for reshape: the proposed shape>
- Revisit trigger: <only for park: the event or evidence that would reopen the item>
- Next steps: <step>

## Limitations

- Execution: <parallel | sequential | sequential-disclosed, as in the manifest; sequential-disclosed: the perspectives ran one after another in one context>
- Not covered: <failed or unavailable perspectives, sources not reachable, waived gates>
- Injection attempts: <each one from the intake's "Injection attempts" and the staging files' "Sources unavailable", with where it was found, or "None.">

## Open questions

- <question> — owner: <who could answer>

## Changes since previous iteration

<!-- First iteration: "First iteration." Later: what changed in the epic, the evidence, the assumptions and the recommendation, and why. -->

First iteration.

## Write-back

<!-- Content rules: references/writeback-policy.md. -->

- State: <off | pending-authorization | proposed | done | declined | failed>
- Mode and target: <from config>
- Instruction in this run: <the user's instruction, quoted, or "unattended">
- Outcome: <what was written where, or why not; error text of a failed write>
- Reference: <comment URL, file path or "none">
- Prepared block (every state other than off; rendered from templates/writeback-summary.md, verbatim):

```markdown
<!-- feature-discovery-research:start ITER-01 -->
<rendered block>
<!-- feature-discovery-research:end -->
```
