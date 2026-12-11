# Changelog

## 1.0.0 (2026-12-11)

First release.

- Research lead skill for one epic or feature from a configurable tracker: modes `quick`, `standard`, `deep`, `follow-up`; nine research perspectives run as subagents with read-only tool sets (or one after another, disclosed); a 16-step procedure with a run lock (`run_id`, `heartbeat`, takeover rule) and `attended` recorded in the iteration manifest.
- Outputs per item: living dossier with recommendation and confidence, evidence register deduplicated by normalized `origin_key`, opportunity tree with the do-nothing baseline as comparator, experiments split by assumption kind with success, failure and inconclusive conditions fixed before running and an `outcome`, story proposals for product-owner review, iteration manifests with frozen dossiers whose relative links are rewritten with `../../`.
- Evidence policy: statement tags and confidence anchors; stakeholder statements count as hypotheses, not problem evidence; findings from stakeholder-recruited samples, prototypes or stated preference are capped at `medium` unless replicated; participants of one experiment are separate origins in one channel; injection attempts are recorded in staging and in the intake.
- Decision framework: `go` needs the riskiest desirability or viability assumption supported; `reshape` and `park` need problem evidence `strong`, or `some` with at least `occasional` frequency; parity as the only driver parks the item; open framing gaps give `research-more`, and repeated `research-more` ends in `park` after `research.max_research_more_iterations` (default 2).
- Tracker adapters (read-only): Markdown file, GitHub (with sub-issues), GitLab, Jira, Azure DevOps, Linear, other, pasted item. The item text sits in a fence it cannot close.
- Write-back of a summary block into the epic: off by default, marker lines, comments edited by stored id and only own comments, never unattended into external trackers, a write-back-only run to complete a prepared block.
- Quality gates QG-01 to QG-12 (QG-01, QG-04, QG-11, QG-12 never waivable; QG-08 and QG-10 waivable only in `quick`) and the validator `scripts/validate-dossier.py` (Python 3.9+, standard library) with a `--self-check` of registry, schemas, templates and validation codes.
- Example configuration for a generic product, a worked example item (`TB-142` "Offline mode for boards", two iterations), reference examples on a separate fictional item (`TB-200` "Recurring cards") and evaluation scenarios.
