---
id: <item-slug>-evidence
type: evidence-register
title: "Evidence register: <item title>"
status: current
iteration: ITER-01
---

# Evidence register: <item title>

<!-- One block per evidence item, in ID order; format and field meanings: references/research-record.md section 4 and schemas/evidence-register.md. IDs E-nnn are minted by the research lead only, never reused or renumbered; a retracted item keeps its block with status withdrawn or superseded. Repeats of one original statement share origin_key and point to the first block with duplicate_of. Evidence from the product repository uses repo:<path>@<commit> as source_url and origin_key. Every value is one line; unknown values are the literal unknown. Delete this comment and the example block below. -->

### E-001
- title: <short title of the source>
- source_url: https://example.com/<page>
- source_type: first-party-docs
- publisher: <publisher or unknown>
- published: 2026-01-15
- retrieved: 2026-01-31
- evidence_class: verified-fact
- origin_key: https://example.com/<page>
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "<verbatim quote or exact observation>"
- interpretation: <what it means for the item>
- limitations: <what it does not show, bias, age>
