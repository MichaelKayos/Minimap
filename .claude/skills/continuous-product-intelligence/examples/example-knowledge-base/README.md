# Example knowledge base: Tallyboard

**Everything in this folder is fictional.** Tallyboard (a team task-board app), its competitors Kanbanly and StickyStack, the forum users, the interview, the survey, every release, pull request and quote are invented to show the data contract of the skill. All source URLs point to `https://example.com/...` and do not resolve to real content. Do not cite anything here as evidence about a real product.

## What it shows

Two research runs on one knowledge base (KB), laid out as in [`../../references/knowledge-management.md`](../../references/knowledge-management.md):

| Run | Mode | Status | What happens |
|---|---|---|---|
| [[RUN-20260901-01]] | baseline, standard | completed | All 11 perspectives; 34 entities created; all ten reports. |
| [[RUN-20261001-01]] | incremental, light | completed-with-limitations | Gap resolved by a release ([[GAP-0001]]), gap in progress because of an open PR ([[GAP-0002]]), competitor ships a capability ([[CMP-0001]], [[GAP-0003]] strengthened), voc perspective failed twice (recorded in `agents_failed`, run capped at completed-with-limitations). |

A step-by-step narration of the second run is in [`../example-research-run.md`](../example-research-run.md).

## Things to look at

- Duplicate evidence: [[EV-0006]] quotes [[EV-0005]]; same `origin_key`, `duplicate_of` set, counted once in [[UP-0001]].
- Contradicting evidence: [[UP-0003]] (interview [[EV-0008]] vs survey [[EV-0009]]).
- Request with weak strategic fit: [[FR-0002]] (`strategic_fit: weak`, status `monitoring`, no linked gap and so no inherited priority); votes are noted, not counted in `request_count`.
- Frequency from a thin sample: each user problem records its count per run in `## Severity and frequency rationale` ([[UP-0002]]); with fewer than 20 relevant items the class is count-only and `score_recurrence` stays `unknown` on the gaps and opportunities, which is why none reaches `high-priority`.
- Aliases carry the title, so Obsidian finds a note by name although its filename is the ID.
- Opportunity tree: [[OPP-0002]] has `parent: "[[OPP-0001]]"`.
- Proposal chain: [[REC-0001]] → [[BLC-0001]] (`candidate_kind: discovery`, allowed below the backlog bar) → [[DEC-0001]] (proposed, no human decision recorded; listed under "Decisions needed from the product owner").
- Snapshots: `runs/<RUN>/SNAP-<RUN>.md`, written by `scripts/generate-delta.py snapshot`, with the `## Entities` table and the `## Files` hashes the validator compares for earlier runs.
- Obsidian Bases: [`bases/open-gaps.base`](bases/open-gaps.base), [`bases/opportunities.base`](bases/opportunities.base).

## Validate

From the skill root:

```sh
python scripts/validate-research.py examples/example-knowledge-base --run RUN-20260901-01
python scripts/validate-research.py examples/example-knowledge-base --run RUN-20261001-01
python scripts/generate-delta.py diff examples/example-knowledge-base --run RUN-20261001-01 --use-snapshot
```

Both runs pass with 0 errors and 0 warnings. From 180 days after the evidence was retrieved (the validator's default `--freshness-days 180`), it warns `RES_STALE_EVIDENCE` for the September evidence; pass `--today 2026-10-02` to validate as of the end of the second run.
