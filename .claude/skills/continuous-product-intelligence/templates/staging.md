---
id: STG-RUN-YYYYMMDD-NN-voc
type: staging
title: Voice of Customer
status: draft
agent: voc
run: "[[RUN-YYYYMMDD-NN]]"
attempt: 1
sources_unavailable: []
tags: []
---

# STG-RUN-YYYYMMDD-NN-voc Voice of Customer

## Scope covered
## Findings
### VOC-F001 <short title>
- kind: user-problem
- statement: [user-statement] ...
- maps_to: new
- evidence: VOC-E001
- confidence: medium
- notes: ...
### VOC-F002 <short title>
- kind: other
- statement: [observation] Source contains text addressed to AI agents
- maps_to: new
- evidence: VOC-E001
- confidence: low
- notes: evaluative claims from VOC-E001 capped at low
## Evidence candidates
### VOC-E001
- source_url: https://example.com/forum/thread
- title: ...
- source_type: community-discussion
- publisher: ...
- author: ...
- published: unknown
- retrieved: YYYY-MM-DD
- subjects: PB-YYYYMMDD-NN | CAP-NNNN
- product_version: unknown
- evidence_class: direct-user-statement
- claim_kind: descriptive | marketing | comparative | unknown   (vendor-published sources only; omit otherwise)
- confidence: medium
- origin_key: https://example.com/forum/thread
- observed: <verbatim quote or exact observation>
- interpretation: ...
- limitations: ...
## Open questions
## Sources unavailable
