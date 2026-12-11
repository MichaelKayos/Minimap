# Changelog

All notable changes to this skill are documented in this file. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the skill uses [Semantic Versioning](https://semver.org/): a change to `schemas/registry.json` that existing knowledge bases fail to validate against is a major version.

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
