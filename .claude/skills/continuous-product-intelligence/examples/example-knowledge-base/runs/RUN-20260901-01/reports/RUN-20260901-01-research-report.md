---
id: RUN-20260901-01-research-report
type: report
title: Research report RUN-20260901-01
status: final
report_kind: research-report
run: "[[RUN-20260901-01]]"
created: 2026-09-02
tags: []
---

# RUN-20260901-01-research-report Research report

Run [[RUN-20260901-01]] · mode: baseline · depth: standard · focus: none · execution: parallel-subagents

## 1. Executive summary

- [fact] Summary in [[RUN-20260901-01-executive-summary]].

## 2. Objectives and scope

- [fact] First research run: baseline of the product, competitors, user problems, gaps and opportunities; look-back 30 days to 2026-09-01 with older open items as context; all 11 perspectives.

## 3. Product baseline

- [fact] [[PB-20260901-01]]: main at a1b2c3d4e5f6, release 2.3.0, no PRs touching the assessed capabilities.

## 4. Methodology

- [fact] Primary sources first (docs, release notes, repositories), then first-party feedback and research, then community and secondary analysis. Duplicates merged by origin_key. Search logs in the staging files.

## 5. Market landscape

- [fact] Two alternatives assessed: one direct commercial ([[CMP-0001]]), one open-source indirect ([[CMP-0002]]).

## 6. Market and technology trends

- [signal] [[MS-0001]] offline expectation for field teams, emerging, one source.

## 7. Competitor landscape

| Competitor | Category | Licensing | Status | Delta |
|---|---|---|---|---|
| [[CMP-0001]] | direct | commercial | active | new |
| [[CMP-0002]] | indirect | open-source | active | new |

## 8. Competitor profiles

- [fact] [[CMP-0001]]: recurring cards and two-way calendar sync available; offline planned ([[EV-0002]], [[EV-0003]]).
- [fact] [[CMP-0002]]: local-first offline boards, recurring cards, no calendar sync ([[EV-0004]]).

## 9. Competitive capability matrix

- [fact] See [[RUN-20260901-01-capability-matrix]].

## 10. Voice of Customer

- [user-statement] Forum, issue tracker and feedback portal reviewed; 5 evidence candidates, 4 distinct origins.

## 11. User problems and unmet needs

- [user-statement] [[UP-0001]], [[UP-0002]], [[UP-0003]]; see [[RUN-20260901-01-needs-inventory]].

## 12. Feature requests

- [user-statement] [[FR-0001]] calendar sync (one issue with 14 reactions, fit strong); [[FR-0002]] time tracking with invoicing (one idea with 6 votes, fit weak, no linked gap).

## 13. UX evaluation

- [observation] First-party research only: one interview and the Q3 survey ([[EV-0008]], [[EV-0009]]); no usability observation of the product itself.

## 14. Capability evaluation

- [fact] [[CAP-0001]] released; [[CAP-0002]], [[CAP-0003]], [[CAP-0004]] missing in 2.3.0 ([[EV-0001]]).

## 15. Technical and quality assessment

- [inference] Offline access would need a local data layer; effort unknown.

## 16. Security, privacy and trust

- [fact] [[CMP-0002]] keeps data local ([[EV-0004]]); [unknown] no user demand for data ownership found.

## 17. Business assessment

- [unknown] Tallyboard plans and prices not documented; the invoicing request comes from agencies, outside the documented positioning.

## 18. Gap analysis

- [fact] [[GAP-0003]] needs-validation, [[GAP-0002]] and [[GAP-0001]] monitor; see [[RUN-20260901-01-gap-inventory]].

## 19. Opportunity analysis

- [hypothesis] [[OPP-0001]] and child [[OPP-0002]]; see [[RUN-20260901-01-opportunity-inventory]].

## 20. Prioritized recommendations

- [recommendation] [[REC-0001]] validate offline needs before scoping. Proposal for product-owner review.

## 21. Roadmap and backlog implications

- [recommendation] [[BLC-0001]] discovery spike. Proposals only; no roadmap change is implied.

## 22. Limitations

- [fact] English sources only; no analytics; market signal rests on one secondary source.

## 23. Open questions and validation needs

- [unknown] Share of field users without connectivity; problem behind the invoicing request; Tallyboard pricing.

## 24. Evidence register

| Evidence | Title | Source type | Publisher | Published | Retrieved | Class | Confidence |
|---|---|---|---|---|---|---|---|
| [[EV-0001]] | Tallyboard help center: boards and cards (v2.3) | first-party-docs | Tallyboard | 2026-07-14 | 2026-09-01 | verified-fact | high |
| [[EV-0002]] | Kanbanly help center: feature overview | first-party-docs | Kanbanly | 2026-08-20 | 2026-09-01 | verified-fact | high |
| [[EV-0003]] | Kanbanly public roadmap: offline mode | first-party-docs | Kanbanly | 2026-08-05 | 2026-09-01 | verified-fact | high |
| [[EV-0004]] | StickyStack repository README | source-code | StickyStack contributors | 2026-08-28 | 2026-09-01 | verified-fact | high |
| [[EV-0005]] | Community forum: re-creating weekly chores by hand | community-discussion | Tallyboard community forum | 2026-08-11 | 2026-09-01 | direct-user-statement | medium |
| [[EV-0006]] | Review site: quote of the forum post (duplicate of [[EV-0005]]) | independent-review | Example review site | 2026-08-19 | 2026-09-01 | direct-user-statement | low |
| [[EV-0007]] | Tallyboard issue 188: two-way calendar sync | issue-tracker | Tallyboard issue tracker | 2026-03-02 | 2026-09-01 | repeated-signal | medium |
| [[EV-0008]] | Interview notes: field service coordinator 03 | interview | Tallyboard product team | 2026-08-22 | 2026-09-02 | direct-user-statement | medium |
| [[EV-0009]] | Customer survey Q3 2026: connectivity of field users | survey | Tallyboard product team | 2026-08-30 | 2026-09-02 | repeated-signal | medium |
| [[EV-0010]] | Feedback portal: time tracking with invoicing | first-party-feedback | Tallyboard feedback portal | 2026-06-03 | 2026-09-01 | repeated-signal | medium |
| [[EV-0011]] | Market analysis: field teams expect offline-capable work apps | market-analysis | Example analyst blog | 2026-06-18 | 2026-09-01 | research-observation | low |
| [[EV-0012]] | Community forum: deadlines kept in a separate calendar | community-discussion | Tallyboard community forum | 2026-08-25 | 2026-09-01 | direct-user-statement | medium |
