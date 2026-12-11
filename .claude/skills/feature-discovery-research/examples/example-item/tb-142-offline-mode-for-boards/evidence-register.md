---
id: tb-142-offline-mode-for-boards-evidence
type: evidence-register
title: "Evidence register: Offline mode for boards"
status: current
iteration: ITER-02
---

# Evidence register: Offline mode for boards

Fictional example: every source below is invented (see [`../README.md`](../README.md)).

### E-001
- title: Mobile board snapshot cache
- source_url: repo:apps/mobile/src/cache/board-snapshot.ts@4f2a9c1
- source_type: source-code
- publisher: Tallyboard
- published: unknown
- retrieved: 2026-03-10
- evidence_class: verified-fact
- origin_key: repo:apps/mobile/src/cache/board-snapshot.ts@4f2a9c1
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "saveSnapshot() writes the full card data of the 10 most recently opened boards, encrypted with a keystore key; loadBoard() reads it only when the network request succeeds slowly (cold start); clearSnapshot() runs on sign-out. Added in commit 1d0e7aa, contained in tag v2.8.0."
- interpretation: A released, encrypted device cache of recent boards exists; offline it is not used, and sign-out deletes it.
- limitations: Code at one commit; behaviour on remote access revocation not covered by this file.

### E-002
- title: Sync layer operation apply
- source_url: repo:packages/sync/src/apply-ops.ts@4f2a9c1
- source_type: source-code
- publisher: Tallyboard
- published: unknown
- retrieved: 2026-03-10
- evidence_class: verified-fact
- origin_key: repo:packages/sync/src/apply-ops.ts@4f2a9c1
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "applyOp() writes each incoming operation over the stored card fields in arrival order (last write wins); no queue for operations created offline, no version check, no conflict record."
- interpretation: Offline edits would need a queue and a conflict policy that do not exist.
- limitations: Code at one commit; planned changes outside the repository not visible.

### E-003
- title: Tallyboard vision 2026
- source_url: repo:docs/vision.md@4f2a9c1
- source_type: internal-doc
- publisher: Tallyboard
- published: 2026-01-08
- retrieved: 2026-03-10
- evidence_class: verified-fact
- origin_key: repo:docs/vision.md@4f2a9c1
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "For 2026 we focus on teams who work away from the desk: the board has to be with them wherever the work happens."
- interpretation: The problem behind the item matches the stated focus; the vision names no solution.
- limitations: A vision statement, not a commitment to a feature.

### E-004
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

### E-005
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

### E-006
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

### E-007
- title: Social post quoting the tunnel thread
- source_url: https://example.com/social/post/88123
- source_type: social-media
- publisher: unknown
- published: 2026-02-21
- retrieved: 2026-03-10
- evidence_class: direct-user-statement
- origin_key: https://example.com/tallyboard-community/t/4471
- duplicate_of: E-004
- confidence: low
- status: current
- iteration: ITER-01
- observed: "Same here!! 'Every time the train enters the tunnel my board is gone' — Tallyboard please fix"
- interpretation: Repeats the forum statement of E-004; adds no independent origin.
- limitations: Anonymous account; quotes E-004 and is never counted for independence.

### E-008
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

### E-009
- title: "Example Boards help: Using boards offline"
- source_url: https://example.com/exampleboards/help/offline
- source_type: first-party-docs
- publisher: Example Boards
- published: 2025-11-04
- retrieved: 2026-03-11
- evidence_class: verified-fact
- origin_key: https://example.com/exampleboards/help/offline
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Boards you opened in the last 7 days are available to view when you're offline in the iOS and Android apps. Editing requires a connection."
- interpretation: A direct alternative claims read-only offline viewing on mobile, not editing.
- limitations: Vendor documentation; not inspected in the product.

### E-010
- title: "Sample Kanban docs: Offline mode"
- source_url: https://example.com/samplekanban/docs/offline-mode
- source_type: first-party-docs
- publisher: Sample Kanban
- published: 2025-06-30
- retrieved: 2026-03-11
- evidence_class: verified-fact
- origin_key: https://example.com/samplekanban/docs/offline-mode
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Create, edit and move cards offline on web, desktop and mobile. Your changes sync automatically when you reconnect."
- interpretation: Another alternative claims full offline editing on all clients.
- limitations: Vendor documentation; conflict handling not described.

### E-011
- title: "Review: Sample Kanban offline mode tested"
- source_url: https://example.com/reviews/sample-kanban-offline
- source_type: independent-review
- publisher: Example Reviews
- published: 2025-12-02
- retrieved: 2026-03-11
- evidence_class: direct-user-statement
- origin_key: https://example.com/reviews/sample-kanban-offline
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "When two of us edited the same card offline, the later sync silently overwrote my colleague's description."
- interpretation: Full offline editing without conflict handling loses work in practice.
- limitations: One reviewer, one scenario; product version not stated.

### E-012
- title: "Product inspection: mobile app 2.8.1 offline"
- source_url: https://example.com/tallyboard/releases/2.8.1
- source_type: product-inspection
- publisher: Tallyboard
- published: 2026-02-18
- retrieved: 2026-03-11
- evidence_class: research-observation
- origin_key: https://example.com/tallyboard/releases/2.8.1
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-01
- observed: "Airplane mode on, open board 'Site jobs' viewed 5 minutes earlier: screen 'Couldn't load board. Check your connection.', no cards shown; reproduced 3 times on 2026-03-11."
- interpretation: Offline users of the released app see nothing, although the snapshot exists on the device.
- limitations: One device, Android only; iOS not inspected.

### E-013
- title: "Guide: Storing app data on mobile devices"
- source_url: https://example.com/security-guides/mobile-local-storage
- source_type: research-publication
- publisher: Example Security Foundation
- published: 2025-05-12
- retrieved: 2026-03-11
- evidence_class: verified-fact
- origin_key: https://example.com/security-guides/mobile-local-storage
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-01
- observed: "Sensitive data cached on the device should be encrypted with a key held in the platform keystore and removed on logout and on remote session revocation."
- interpretation: The snapshot meets the first two points; remote revocation is the open point.
- limitations: General guidance, not specific to task boards.

### E-014
- title: "EXP-01 and EXP-03 sessions: tally against both success criteria"
- source_url: doc:research-notes/2026-04-tb142-prototype-sessions.md
- source_type: interview
- publisher: Tallyboard product team
- published: 2026-04-16
- retrieved: 2026-04-20
- evidence_class: research-observation
- origin_key: doc:research-notes/2026-04-tb142-prototype-sessions.md
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-02
- observed: "8 sessions, 2026-04-07 to 2026-04-15. Found the next three cards without help: 7 of 8 (P2 needed help). Described a situation in the last month: 7 of 8 (P5 none). Looked for the last update time: 4 of 8. Would also mark cards done offline: 3 of 8."
- interpretation: Each experiment is scored against its own criterion: EXP-01 (at least 5 of 8 describe a recent situation) is met with 7 of 8, EXP-03 (at least 5 of 8 find their next three cards without help) with 7 of 8. Minted in step 3 of ITER-02 from the notes handed over by the product owner; the eight participants are eight origins in one channel.
- limitations: One segment; participants recruited by the product owner from existing customers; a clickable prototype, not real use; stated past behavior. Findings from it are capped at medium until replicated.

### E-015
- title: "EXP-01 session P3: seeing is enough on site"
- source_url: doc:research-notes/2026-04-tb142-prototype-sessions.md/P3
- source_type: interview
- publisher: Tallyboard product team
- published: 2026-04-16
- retrieved: 2026-04-20
- evidence_class: direct-user-statement
- origin_key: doc:research-notes/2026-04-tb142-prototype-sessions.md/P3
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-02
- observed: "I just need to see what's next and the address. Ticking things off can wait until I'm back in the van."
- interpretation: For this technician read-only viewing covers the on-site need.
- limitations: One participant, recruited by the product owner; stated behavior in a prototype session.

### E-016
- title: "EXP-01 session P6: ticking off on site"
- source_url: doc:research-notes/2026-04-tb142-prototype-sessions.md/P6
- source_type: interview
- publisher: Tallyboard product team
- published: 2026-04-16
- retrieved: 2026-04-20
- evidence_class: direct-user-statement
- origin_key: doc:research-notes/2026-04-tb142-prototype-sessions.md/P6
- duplicate_of: none
- confidence: medium
- status: current
- iteration: ITER-02
- observed: "If I can see it, I want to tick it off right there. Otherwise I still need my paper."
- interpretation: For this technician the paper workaround ends only with offline status changes.
- limitations: One participant, recruited by the product owner; stated behavior in a prototype session.

### E-017
- title: "Support desk export Q1 2026, tag offline"
- source_url: doc:support-exports/2026-q1-offline-tag.csv
- source_type: analytics
- publisher: Tallyboard support team
- published: 2026-04-10
- retrieved: 2026-04-20
- evidence_class: repeated-signal
- origin_key: doc:support-exports/2026-q1-offline-tag.csv
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-02
- observed: "Q1 2026: 2,310 tickets in total; 41 tagged 'offline'; 29 of the 41 from accounts on the field-service plan."
- interpretation: Offline access costs support time, concentrated in the field-service plan.
- limitations: Tags set by support agents, not audited; tickets count contacts, not users; no renewal data.

### E-018
- title: "TB-150: Mobile app rewrite"
- source_url: tracker:TB-150
- source_type: issue-tracker
- publisher: Tallyboard mobile team
- published: 2026-04-02
- retrieved: 2026-04-20
- evidence_class: verified-fact
- origin_key: tracker:TB-150
- duplicate_of: none
- confidence: high
- status: current
- iteration: ITER-02
- observed: "Status: in progress. Rewrite of navigation and data layer, target Q3 2026. Kept as is: snapshot cache API (saveSnapshot, loadBoard, clearSnapshot)."
- interpretation: A read-only offline slice built on the snapshot API survives the rewrite.
- limitations: A plan in a ticket; the target date and scope may change.

### E-019
- title: "Example Boards help: Using boards offline (offline indicator)"
- source_url: https://example.com/exampleboards/help/offline
- source_type: first-party-docs
- publisher: Example Boards
- published: 2025-11-04
- retrieved: 2026-04-20
- evidence_class: verified-fact
- origin_key: https://example.com/exampleboards/help/offline
- duplicate_of: E-009
- confidence: medium
- status: current
- iteration: ITER-02
- observed: "Offline boards show 'Last synced' with the time of the last update at the top of the board."
- interpretation: The alternative pairs read-only offline viewing with an explicit age of the data; a new quote from the origin of E-009, not a new origin.
- limitations: Vendor documentation, same page as E-009; not inspected in the product.
