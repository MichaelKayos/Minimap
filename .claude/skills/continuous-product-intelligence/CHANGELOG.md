# Changelog

All notable changes to this skill are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the skill uses [Semantic Versioning](https://semver.org/): a change to `schemas/registry.json` that existing knowledge bases fail to validate against is a major version.

## [1.1.0] - 2026-12-12

Lessons from the first real baseline run, and a reader's page for every run.

### Added

- SOP step 27 **HTML report**: `scripts/build-html-report.py` renders a finished run and the KB it leaves as one self-contained page `html/<RUN>.html`, set like a printed timetable: an overview of figures and small charts first (every part links into its table), then the decisions awaiting the product owner, each with its route through recommendation, gap and evidence, then numbered tables, a detail sheet for every note and a register. Offline (embedded Archivo fonts under SIL OFL in `scripts/fonts/`, Content-Security-Policy), all note text escaped, status always written as a word, light and dark, printable; `--lang en|de`. Documented in [knowledge-management §13](references/knowledge-management.md#13-html-report).
- Validator codes `RUN_HTML_MISSING` (a run at step 28 without its page) and `RUN_STEP_LEGACY` (warning for runs finished at step 27 under the earlier procedure); builder code `HTML_RUN_MISSING`.
- `origin_key` rule 8: files of the own repository are keyed `repo:<path>`, so two perspectives reading one file make one evidence note.
- `scripts/staging-digest.py`: the lead's digest before step 11 (findings, the same entity from several perspectives, evidence grouped by canonical `origin_key`, origins that already have an evidence note, repository files not keyed `repo:<path>`); shared parsing in `scripts/cpi_staging.py`.
- Validator warnings `RES_REPO_ORIGIN` (repository file not keyed `repo:<path>`, or keyed with a commit) and `RUN_LEAD_CHANGE` (merge map changes a perspective's confidence or kind without `lead: ..., cause: ...`).

### Changed

- The procedure has 28 steps; the final summary moves to step 28, sets `current_step: 28` and names the HTML report. Finished runs at `current_step: 27` still validate, with a warning.
- Step 8: perspectives may read the baseline note when the KB sits inside the product repository; only the rest of the KB folder is forbidden by name.
- Lead context: run `staging-digest.py` before step 11 and merge from the digest.
- Step 4: the lead runs `git fetch --tags origin` and builds the baseline at `origin/<default>`, reading files through `git show <commit>:<file>`; checkout, pull and every other Git write stay forbidden. The first run had to describe a clone that was behind main.
- A superseded evidence note no longer counts as a repeat of its origin (`RES_DUPLICATE_ORIGIN`): a repository file read again at a newer commit gets a new note with the same `repo:<path>` key.
- Step 11: a lead change to a perspective's value carries its cause in the merge map; minted IDs are final, and follow-up evidence (step 15) takes the next free numbers.
- Steps 16 to 23: provisional IDs are replaced by stable IDs while writing notes and reports.
- The example knowledge base ends both runs at step 28 and includes their HTML pages.

## [1.0.0] - 2026-12-11

First release.

### Added

- `SKILL.md` orchestration: four modes (`baseline`, `incremental` at light or standard depth, `focused`, `deep`), the perspective table per mode and depth, the 27-step procedure, dispatch rules with a disclosed sequential fallback (`sequential-disclosed`), and the rules for finishing a run.
- Eleven research perspective briefs under `agents/`, critical review included; the rules shared by all briefs sit in one block marked `<!-- shared:start -->` / `<!-- shared:end -->`, identical in every brief.
- References: knowledge management data contract, research SOP (resumption, stale locks, retries, light-depth notes, lead context, previous-state edge cases including placeholder runs for lost history), quality gates QG-01 to QG-19 with the script codes each relies on, research and evidence methodology, source evaluation, capability taxonomy, user research, competitive analysis, gap analysis, prioritization, opportunity management, continuous discovery, delta methodology, automation and scheduling.
- Product baseline with `release_basis` (`tagged-release`, `release-branch`, `default-branch`; configurable as `repository.release_basis`), baseline reuse when commit and release are unchanged, and early-stage rules for `idea` and `mvp` products.
- Evidence handling: evidence classes and statement tags, `origin_key` independence (observations keyed by subject), `claim_kind` (`descriptive`, `marketing`, `comparative`, `unknown`) with rank rules, freshness per area with revalidation, the untrusted-content rule with the `[embedded-instructions]` marker, and sensitive findings withheld from every note and report and handed to the user privately.
- Frequency per fixed window with a minimum sample, decay after `research.frequency_decay_runs`, a vote floor and a per-run record line in each problem note.
- Prioritization with nine criteria in the attractiveness mean (`score_evidence` feeds confidence instead), a priority class decision table, and proposed decisions (`DEC`) when demand meets weak strategic fit; the executive summary lists them under "Decisions needed from the product owner" and the quality report ages them.
- Backlog candidates as proposals for product-owner review with `candidate_kind` (`discovery` for validation work below the bar, `delivery` for validated work only); human-only statuses and priority classes require a decided `DEC` that names the note itself.
- Schemas for all note types with `schemas/registry.json` as the machine-readable source of fields, enums, status classes, release-to-state mapping, required reports per mode and depth, gates and the perspective table; templates for entity notes (aliases carry the title) and the ten report kinds.
- Snapshots with an `## Entities` table (content hash per living entity) and a `## Files` table (hashes of the run folder and the run's baseline) that the validator checks for every earlier completed run.
- Validation tooling (Python 3.9+, standard library only): `validate-frontmatter.py`, `validate-references.py`, `validate-research.py` (run checks and `--self-check` of the package), `generate-delta.py` (`snapshot` and `diff`); exit codes 0, 1, 2 and 3 (internal error).
- Automation guidance: cadence and relative cost per mode, unattended-run rules, a wrapper with lock, skill checksum and exit codes that never push on failure, mutually exclusive cron lines, a two-job GitHub Actions workflow with a read-only agent step, and a scoped headless permission list.
- Configuration example with documented defaults, an example configuration for a real open-source repository, a worked two-run example knowledge base of the fictional product Tallyboard, 21 skill evaluation scenarios with expected behaviours, and package tests (`tests/check-package.py`, `tests/scripts/run_tests.py`).
