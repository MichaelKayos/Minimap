---
id: STG-ITER-01-problem
type: staging
title: "Staging ITER-01: problem"
status: complete
agent: problem
iteration: ITER-01
attempt: 1
tags: []
---

# Staging ITER-01: problem

## Scope covered

- Questions: Q-problem-01, Q-problem-02, Q-problem-03
- Queries:
  - Q-problem-01 | Tallyboard community forum (example.com/tallyboard-community) | offline OR "no signal" OR tunnel OR "no connection" | 2026-03-10 | read 14, relevant 2 | answered
  - Q-problem-01 | Tallyboard feedback board (example.com/tallyboard-feedback) | offline | 2026-03-10 | read 3, relevant 1 | answered
  - Q-problem-01 | social site example.com/social | "tallyboard offline" | 2026-03-10 | read 6, relevant 1 | saturated
  - Q-problem-02 | backlog, linked item | backlog/TB-131 | 2026-03-10 | read 1, relevant 1 | answered
  - Q-problem-03 | Tallyboard community forum | paper OR "write down" OR "type back" | 2026-03-10 | read 5, relevant 1 | answered
- Sources read: 14 forum threads, 3 feedback-board ideas, TB-131, 6 social posts
- Negative results: no forum thread or feedback idea from agencies (the second configured audience) mentions offline use; channels searched: forum, feedback board, backlog, social media (4)
- Stop: answered, 12 of 25 searches, 24 of 30 sources

## Findings

### PROBLEM-F01 Commuters and field technicians cannot see their boards without a connection
- kind: problem
- statement: [signal] People who work on trains or at customer sites without signal cannot open their boards and lose track of their next tasks.
- evidence: PROBLEM-E01, PROBLEM-E02, PROBLEM-E03, PROBLEM-E04
- confidence: medium
- notes: answers: Q-problem-01; assumption: A-01 supports; frequency: recurring (3 independent origins in 2 of 4 channels searched); PROBLEM-E04 repeats PROBLEM-E01 and is not counted; cost per user unknown

### PROBLEM-F02 One field-service customer asks to edit cards offline
- kind: user-need
- statement: [user-statement] One field-service customer asks to create and edit cards at sites without signal, not only to read them.
- evidence: PROBLEM-E05
- confidence: medium
- notes: answers: Q-problem-02; assumption: A-02 supports; request: create and edit cards offline; frequency: isolated (1 origin); phrased as a solution, the job behind it (record work done) may need less than full editing

### PROBLEM-F03 Paper notes as workaround
- kind: workaround
- statement: [user-statement] One field technician writes the day's tasks on paper and re-enters progress in the evening.
- evidence: PROBLEM-E02
- confidence: low
- notes: answers: Q-problem-03; related: PROBLEM-F01; frequency: isolated (1 origin); cost of the workaround not stated

## Evidence candidates

### PROBLEM-E01
- title: "Forum thread: board gone in the tunnel"
- source_url: https://example.com/tallyboard-community/t/4471
- source_type: community-discussion
- publisher: Tallyboard community
- published: 2026-02-20
- retrieved: 2026-03-10
- evidence_class: direct-user-statement
- origin_key: https://example.com/tallyboard-community/t/4471
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Every time the train enters the tunnel my board is gone and I can't even see what I planned for the morning."
- interpretation: A commuting user loses board access during short connectivity gaps and with it the plan for the day.
- limitations: Single user, self-reported, no frequency; does not say whether editing is needed.

### PROBLEM-E02
- title: "Forum thread: basements and paper lists"
- source_url: https://example.com/tallyboard-community/t/4502
- source_type: community-discussion
- publisher: Tallyboard community
- published: 2026-02-26
- retrieved: 2026-03-10
- evidence_class: direct-user-statement
- origin_key: https://example.com/tallyboard-community/t/4502
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Half my jobs are in basements with no signal. I copy my cards onto paper in the morning and type everything back in at night."
- interpretation: A field technician cannot see the board on site and keeps a paper copy as workaround.
- limitations: Single user; effort of the workaround not stated.

### PROBLEM-E03
- title: "Feedback board idea 312: Offline access to boards"
- source_url: https://example.com/tallyboard-feedback/ideas/312
- source_type: first-party-feedback
- publisher: Tallyboard
- published: 2025-09-14
- retrieved: 2026-03-10
- evidence_class: repeated-signal
- origin_key: https://example.com/tallyboard-feedback/ideas/312
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Offline access to boards. 57 votes, 12 comments; 9 comments mention trains, flights or customer sites."
- interpretation: Demand for seeing boards offline recurs across many users; the idea does not specify editing.
- limitations: Votes are not unique users per account; voters are self-selected.

### PROBLEM-E04
- title: "Social post quoting the tunnel thread"
- source_url: https://example.com/social/post/88123
- source_type: social-media
- publisher: unknown
- published: 2026-02-21
- retrieved: 2026-03-10
- evidence_class: direct-user-statement
- origin_key: https://example.com/tallyboard-community/t/4471
- duplicate_of: PROBLEM-E01
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Same here!! 'Every time the train enters the tunnel my board is gone' — Tallyboard please fix"
- interpretation: Repeats the forum statement; the agreement adds no independent origin.
- limitations: Anonymous account; quotes PROBLEM-E01.

### PROBLEM-E05
- title: "TB-131: Customer request, offline editing at sites"
- source_url: tracker:TB-131
- source_type: issue-tracker
- publisher: Tallyboard customer success
- published: 2026-01-19
- retrieved: 2026-03-10
- evidence_class: direct-user-statement
- origin_key: tracker:TB-131
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Customer (field-service account) asks: our technicians need to create and edit cards at sites without signal."
- interpretation: One field-service customer frames the need as editing, not only viewing.
- limitations: Second-hand through customer success; one account.

## Assumptions spotted

- [hypothesis] A-01: People who work away from reliable connectivity need to see their boards while offline - supported by PROBLEM-F01
- [hypothesis] A-02: Users also need to change cards offline - supported by PROBLEM-F02
- [hypothesis] new: Agencies are not affected by the problem - kind: desirability - importance: low - evidence: none

## Open questions

- How often per week does a field technician lose access, and for how long? - would be answered by: support desk data or interviews
- Would read-only access end the paper workaround, or do technicians need to record progress on site? - would be answered by: interviews or a prototype test

## Sources unavailable

- Tallyboard support desk: not authorized (agent login)
