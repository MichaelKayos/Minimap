# continuous-product-intelligence

An agent skill that runs recurring, evidence-backed product research for a software product (market, competitors, users, capabilities, gaps, opportunities) and keeps the results in a Markdown knowledge base (KB) that grows from run to run. A research lead plans each run, dispatches up to eleven research perspectives as subagents, merges their findings under stable IDs, and writes reports, a delta against the previous run, and proposals for product-owner review.

It is an operational procedure, not a prompt collection: every run follows the same 28 steps, cites evidence for every significant claim, distinguishes released from planned functionality, and is checked by 19 quality gates and validation scripts.

What it does not do: change the product's code, roadmap or backlog, create external tickets, or schedule itself. Recommendations and backlog candidates are proposals.

## Package layout

```
continuous-product-intelligence/
  SKILL.md                     orchestration: modes, perspectives, the 28 steps, finishing rules
  README.md                    this file
  CHANGELOG.md
  agents/                      briefs for the 11 research perspectives (one file each)
  references/
    knowledge-management.md    data contract: KB layout, IDs, frontmatter, staging, manifest, snapshots
    research-sop.md            the 28 steps in detail
    quality-gates.md           QG-01 to QG-19
    automation-and-scheduling.md   cadence, unattended runs, schedulers
    research-methodology.md, evidence-policy.md, source-evaluation.md
    capability-taxonomy.md, user-research-methodology.md,
    competitive-analysis-methodology.md, gap-analysis-methodology.md
    prioritization-framework.md, opportunity-management.md, continuous-discovery.md
    research-delta-methodology.md
    html-report-design.md      look and components of the HTML report (step 27)
  schemas/
    registry.json              machine-readable types, fields, enums (source of truth)
    <type>.md                  one document per note type
  templates/                   note and report templates
  config/
    product.config.example.yaml    every configuration key with defaults
  scripts/
    validate-frontmatter.py, validate-references.py, validate-research.py,
    generate-delta.py, staging-digest.py, build-html-report.py,
    cpi_common.py, cpi_staging.py
    fonts/                     Archivo and Archivo Narrow (SIL OFL), embedded into the HTML report
  examples/                    example configuration and worked example
  tests/                       skill evaluation scenarios, expected behaviours, package checks
```

`agents/*.md` are **briefs the lead passes to subagents** in their prompt. They are not registered subagent definitions of any host (not Claude Code `.claude/agents/` files); any runtime that can spawn a subagent with a prompt can use them.

The scripts carry a `.py` extension. This deviates from extensionless script names on purpose: `.py` lets them run on Windows with `python <script>` without a shebang.

## Installation

**Claude Code:** copy the folder `continuous-product-intelligence/` to

- `~/.claude/skills/continuous-product-intelligence/` (all your projects), or
- `.claude/skills/continuous-product-intelligence/` inside a repository (shared with the team; also what CI jobs and cloud sessions see in a fresh clone).

The skill is then listed and loaded when a request matches its description, or invoked explicitly with `/continuous-product-intelligence`.

**Other runtimes** that read `SKILL.md` skills: place the folder in the runtime's skills directory. Runtimes without skill support can pass `SKILL.md` as instructions with the folder readable; the skill reads its references on demand by relative path.

## Quick start

1. Copy [`config/product.config.example.yaml`](config/product.config.example.yaml) to your workspace as `product-intelligence.config.yaml`; set at least `product.name` and `repository.local_path` or `repository.url`.
2. Ask the agent: `Use the continuous-product-intelligence skill to run a baseline for this product with product-intelligence.config.yaml.`
3. Read `docs/research/product-intelligence/runs/<RUN>/reports/<RUN>-executive-summary.md` and the quality report next to it.
4. Commit the KB folder (recommended; the skill does not require Git).
5. Run an incremental run weekly or monthly ([cadence](references/automation-and-scheduling.md#recommended-cadence)).

## Usage

The mode is taken from the request, else from `research.default_mode`, else inferred (see [`SKILL.md`](SKILL.md#modes)).

| Mode | Example prompt |
|---|---|
| baseline | `Run a baseline product intelligence run for this repository with product-intelligence.config.yaml.` |
| incremental, light | `Run a light incremental product intelligence run: what changed since the last run?` |
| incremental, standard | `Run a standard incremental product intelligence run with the monthly scorecard.` |
| focused (competitor) | `Run a focused product intelligence run on competitor CMP-0003.` |
| focused (capability) | `Focused research run on the capability "offline sync": who offers it, which user problems it addresses, and the gap status.` |
| focused (question) | `Focused run on the strategic question: should we target agencies as a segment?` |
| focused (release) | `Focused run before release 2.0: competitive position of the capabilities it ships and the gaps it closes.` |
| deep | `Run a deep product intelligence run: challenge our assumptions, refresh the competitor inventory, revalidate old evidence.` |
| resume | `Resume the interrupted product intelligence run.` (also happens automatically when a run is interrupted) |

Every run ends with a short summary: mode, execution type, the most important findings, changes since the last run, failed or waived gates, and where the reports are.

## Configuration

All keys, their defaults and which are optional: [`config/product.config.example.yaml`](config/product.config.example.yaml). A configuration filled in for a real open-source repository: [`examples/example-product.config.yaml`](examples/example-product.config.yaml). Without a configuration file the skill uses the defaults and lists them in the run manifest; only the product name and the repository location must be determinable.

The KB location is `output.knowledge_base_dir` (default `docs/research/product-intelligence/` in the workspace). Research data never goes into the skill folder.

## Validation tooling

Python 3.9 or later, standard library only. Run from the skill folder (or give the scripts' full path). Output lines are `path:line: LEVEL CODE message` (LEVEL `ERROR` or `WARN`); exit code 0 ok (warnings allowed), 1 errors, 2 usage error, 3 internal error of the script (a defect: the message goes to stderr; report it, the KB is not at fault).

```sh
# Frontmatter of single notes: flat subset, required fields, enums, ID = filename, quoted wikilinks, dates, body tables
python scripts/validate-frontmatter.py <path>...

# Links and IDs across a KB: wikilinks resolve, IDs unique, no provisional IDs outside staging and manifest merge maps, superseded_by/duplicate_of targets exist
python scripts/validate-references.py <kb>

# Both validators plus run-level checks (manifest, staging, required reports per mode, snapshot, evidence, PO-review rules, release status, run status vs gates)
python scripts/validate-research.py <kb> [--run RUN-YYYYMMDD-NN] [--freshness-days N] [--today YYYY-MM-DD]

# Consistency of the skill package itself: registry.json vs schemas/*.md and templates/*.md (no KB needed)
python scripts/validate-research.py --self-check

# Snapshot of all living inventories at run end: writes runs/<RUN>/SNAP-<RUN>.md
python scripts/generate-delta.py snapshot <kb> --run <RUN> [--today YYYY-MM-DD] [--force]

# Markdown draft of mechanical delta classes against the previous completed run (or --previous)
python scripts/generate-delta.py diff <kb> --run <RUN> [--previous <RUN>] [--out <file>] [--use-snapshot]

# Digest of a run's staging files for the lead's merge (before step 11): Markdown to stdout or --out
python scripts/staging-digest.py <kb> --run <RUN> [--agent KEY ...] [--out <file>]

# One self-contained HTML file of the finished run and the KB it leaves: writes html/<RUN>.html
python scripts/build-html-report.py <kb> --run <RUN> [--lang en|de] [--product NAME] [--out <file>]
```

Options:

| Option | Script | Effect |
|---|---|---|
| `--run RUN` | `validate-research.py` | Run whose run-level checks apply; default the latest run folder. |
| `--freshness-days N` | `validate-research.py` | Evidence with `status: current` whose `last_reviewed` is more than N days before `--today` is reported as `RES_STALE_EVIDENCE` (warning); default 180. One value for all areas; the per-area intervals of `evidence.freshness_days` are applied by the lead ([`evidence-policy.md` §8](references/evidence-policy.md#8-freshness-and-staleness)). |
| `--today YYYY-MM-DD` | `validate-research.py`, `generate-delta.py snapshot` | Reference date for staleness, or the snapshot's `created` date; default the system date. Use it to re-check a past run reproducibly. |
| `--force` | `generate-delta.py snapshot` | Overwrite the snapshot of a completed run. Only to repair a snapshot the script itself wrote wrongly; snapshots are otherwise immutable. |
| `--previous RUN` | `generate-delta.py diff` | Compare with this earlier completed run instead of the latest one before `--run`. |
| `--out FILE` | `generate-delta.py diff` | Write the draft to a file (outside the KB) instead of stdout. |
| `--use-snapshot` | `generate-delta.py diff` | Compare the snapshot of `--run` instead of the current KB state, to re-create the delta of a finished run. |
| `--lang en\|de` | `build-html-report.py` | Interface language of the page; pass `output.reports_language`. Note text stays as written. Default `en`. |
| `--product NAME` | `build-html-report.py` | Product name in the masthead; default the last path segment of the baseline's `repository`. |
| `--agent KEY` | `staging-digest.py` | Only these perspectives (repeatable). |
| `--out FILE` | `staging-digest.py` | Write the digest to a file outside the KB instead of stdout. |
| `--out FILE` | `build-html-report.py` | Write the page elsewhere instead of `<kb>/html/<RUN>.html`. |

`generate-delta.py snapshot` writes two tables: `## Entities`, one row per living entity with its content hash, and `## Files`, the sha256-12 of every file of the run folder except the snapshot and the manifest, plus the run's baseline ([`schemas/snapshot.md`](schemas/snapshot.md)). `build-html-report.py` reads the KB and writes nothing else; its page lies outside `runs/`, so it is not hashed and can be rebuilt at any time (layout and safety rules in [knowledge-management §13](references/knowledge-management.md#13-html-report)). It exits 1 with `HTML_RUN_MISSING` when the run has no manifest. `validate-research.py` compares the files of every earlier completed run with that table (`RUN_IMMUTABLE`). Both `snapshot` and `diff` refuse with `DELTA_PARSE` (exit 1) while a note in an entity folder has frontmatter errors, is not UTF-8 or has a type other than its folder's; fix the note first.

Codes (meanings in [`schemas/README.md`](schemas/README.md#validation), the `## Validation` section of each schema document and [`references/quality-gates.md`](references/quality-gates.md), which maps them to gates):

| Prefix | Codes |
|---|---|
| `FM_` frontmatter | `FM_MISSING`, `FM_UNTERMINATED`, `FM_SYNTAX`, `FM_KEY_FORMAT`, `FM_DUPLICATE_KEY`, `FM_INDENT`, `FM_TAB`, `FM_COMMENT`, `FM_CHAR`, `FM_ENCODING`, `FM_QUOTE`, `FM_NEEDS_QUOTES`, `FM_UNQUOTED_WIKILINK`, `FM_INLINE_LIST`, `FM_NESTED_MAP`, `FM_MULTILINE`, `FM_NULL`, `FM_ANCHOR`, `FM_EMPTY_VALUE`, `FM_MISSING_FIELD`, `FM_UNKNOWN_TYPE`, `FM_UNKNOWN_FIELD`, `FM_TYPE`, `FM_DATE`, `FM_LINK`, `FM_STATUS`, `FM_ENUM`, `FM_REGISTRY`, `FM_ID_FILENAME`, `FM_ID_FORMAT`, `FM_ID_MISMATCH` |
| `TABLE_` body tables | `TABLE_MISSING`, `TABLE_COLUMNS`, `TABLE_ROW`, `TABLE_ENUM`, `TABLE_LINK` |
| `REF_` references | `REF_UNRESOLVED`, `REF_DUPLICATE_ID`, `REF_WRONG_FOLDER`, `REF_PROVISIONAL_ID`, `REF_TARGET_MISSING`, `REF_SELF`, `REF_SUPERSEDED_STATUS`, `REF_UNDISCOVERED` |
| `RES_` content rules | `RES_NO_EVIDENCE`, `RES_NO_DECISION`, `RES_DECISION_SOURCE`, `RES_PO_REVIEW`, `RES_EXTERNAL_REF`, `RES_DELIVERY_UNVALIDATED`, `RES_RESOLVED_BY`, `RES_RESOLVED_BASELINE`, `RES_RESOLVED_NOT_RELEASED`, `RES_CAPABILITY_STATE`, `RES_EVIDENCE_DATES`, `RES_STALE_EVIDENCE`, `RES_INDEPENDENT_SOURCES`, `RES_DUPLICATE_ORIGIN`, `RES_REPO_ORIGIN` |
| `RUN_` run checks | `RUN_NONE`, `RUN_MISSING`, `RUN_MANIFEST_MISSING`, `RUN_MANIFEST_TYPE`, `RUN_UNKNOWN_AGENT`, `RUN_UNKNOWN_GATE`, `RUN_MANDATORY_PERSPECTIVE`, `RUN_AGENT_UNACCOUNTED`, `RUN_STAGING_MISSING`, `RUN_STAGING_STATUS`, `RUN_REPORT_MISSING`, `RUN_SEQUENTIAL_UNDISCLOSED`, `RUN_RELEASE_STATUS`, `RUN_HISTORY_MISSING`, `RUN_HISTORY_DUPLICATE`, `RUN_SNAPSHOT_MISSING`, `RUN_COMPLETED_DATE`, `RUN_STEP`, `RUN_STEP_LEGACY`, `RUN_HTML_MISSING`, `RUN_STATUS_GATES`, `RUN_LEAD_CHANGE`, `RUN_GATES_UNACCOUNTED`, `RUN_GAP_NOT_REVIEWED`, `RUN_IMMUTABLE`, `RUN_IMMUTABLE_UNCHECKED` |
| `DELTA_` delta tool | `DELTA_PARSE`, `DELTA_RUN_MISSING`, `DELTA_IMMUTABLE`, `DELTA_SNAPSHOT_MISSING`, `DELTA_MISSING` |
| `HTML_` HTML report | `HTML_RUN_MISSING` |
| `DIGEST_` staging digest | `DIGEST_NO_STAGING` |
| `SELF_` package self-check | `SELF_REGISTRY`, `SELF_NO_SCHEMA_DOC`, `SELF_SCHEMA_MISSING`, `SELF_SCHEMA_UNMAPPED`, `SELF_UNKNOWN_TYPE`, `SELF_FIELDS_TABLE`, `SELF_FIELDS_ROW`, `SELF_FIELD_MISSING`, `SELF_FIELD_EXTRA`, `SELF_FIELD_DUPLICATE`, `SELF_REQUIRED_VALUE`, `SELF_REQUIRED_MISMATCH`, `SELF_TYPE_MISMATCH`, `SELF_ENUM_MISSING`, `SELF_ENUM_UNKNOWN`, `SELF_ENUM_MISMATCH`, `SELF_HUMAN_ONLY`, `SELF_TEMPLATE_MISSING`, `SELF_TEMPLATE_TYPE`, `SELF_TEMPLATE_REPORT_KIND`, `SELF_TEMPLATE_KEY_MISSING`, `SELF_TEMPLATE_KEY_UNKNOWN`, `SELF_PERSPECTIVES`, `SELF_GATES` |

The skill runs these itself in SOP steps 21, 24, 26, 27 and 28. Run `--self-check` after changing `schemas/registry.json`, a schema document or a template.

### Testing the package

For changes to the skill itself (not needed to use it):

- [`tests/check-package.py`](tests/check-package.py): every file is reachable from `SKILL.md` and every relative link resolves. `python tests/check-package.py`, a few seconds.
- [`tests/scripts/run_tests.py`](tests/scripts/run_tests.py): unit tests of the validators and the delta tool on temporary Tallyboard knowledge bases. `python tests/scripts/run_tests.py`, about two minutes.
- [`tests/skill-evaluation-scenarios.md`](tests/skill-evaluation-scenarios.md) and [`tests/expected-behaviors.md`](tests/expected-behaviors.md): how the skill's behaviour is evaluated.

## Scheduled execution

The skill has no scheduler. Cadence, relative cost per mode, unattended-run rules (no questions; the agent writes only inside the KB and never commits or pushes; a wrapper commits the KB to a review branch; one run per KB at a time), scoped permissions, and examples for cron, systemd, Windows Task Scheduler, GitHub Actions, the Claude Code headless CLI and Claude Code Desktop tasks: [`references/automation-and-scheduling.md`](references/automation-and-scheduling.md). Claude Code cloud scheduled tasks are not supported for unattended runs, because their changes persist only when the agent pushes.

## Requirements

- An agent runtime that can load a `SKILL.md` skill and read and write files in the workspace.
- Subagent support recommended. Without it the perspectives run one after another in one context; the run says so (`execution: sequential-disclosed`) and its independence is reduced.
- Web search and fetch for external research; without them only repository and configured local sources are researched, and external perspectives are reported as unavailable.
- `git` for the product baseline; `gh` (GitHub CLI) optional, for pull requests and releases.
- Python 3.9+ for the scripts (standard library only).

## Limitations

- Research covers public or authorized sources only. Public feedback is not the whole market; absence of evidence is reported as `unknown`, not as absence.
- No market sizes, revenue, adoption numbers or effort estimates are produced without evidence; scores stay `unknown` where data is missing.
- Competitor capabilities are verified from documentation, release notes, source code and user reports, not from hands-on use of paid products unless authorized access is configured.
- Quality depends on the runtime: sequential execution, missing web access or small budgets lower coverage, and the quality report states it.
- The KB frontmatter is a flat YAML subset; tools that write nested YAML into notes break validation.
- The KB stores text copied from the web. The skill treats it as untrusted on every run, marks passages addressed to AI agents, and withholds suspected vulnerabilities from notes and reports; staging files keep one-sentence descriptions of them, so share the KB only with people who may see those.

## Changes

See [`CHANGELOG.md`](CHANGELOG.md).

## License

MIT, see [`LICENSE`](LICENSE).
