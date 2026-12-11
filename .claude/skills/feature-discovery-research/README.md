# feature-discovery-research

An agent skill for discovery and research on **one epic or feature that already exists in a backlog**. The agent acts as research lead: it reads the item from your tracker (read-only), inspects your product repository, sends research perspectives out as subagents (problem and users, prior art, market, product fit, feasibility, UX, risk, value, critical review), merges their evidence, and produces:

- a **research dossier** with a recommendation (`go`, `reshape`, `park`, `stop`, `research-more`), confidence, findings tagged and cited against an evidence register;
- an **opportunity tree** with assumptions and proposed **experiments**;
- a **proposed scope** and **story proposals** for the product owner;
- optionally, a short **write-back** summary appended to the epic, only as authorized.

It is standalone: no other skill is needed. Existing research folders can be read as sources. It is product-agnostic; the examples use the fictional team task-board app "Tallyboard" and its epic `TB-142` "Offline mode for boards".

## Layout

```
feature-discovery-research/
  SKILL.md                     # orchestration: modes, perspectives, 16 steps
  README.md
  CHANGELOG.md
  agents/                      # briefs passed to the perspective subagents
  references/                  # SOP, data contract, evidence, methods, gates, adapters, write-back
  schemas/                     # frontmatter per file type; registry.json is the machine-readable source
  templates/                   # file layouts for dossier, tree, register, experiments, stories, ...
  config/
    feature-research.config.example.yaml
  scripts/
    validate-dossier.py        # validator, Python 3.9+ standard library
  examples/                    # worked example
  tests/                       # validator tests, package check, evaluation scenarios
```

Research output lives outside the skill, in the product repository under `output.research_dir` (default `docs/research/feature-research/<item-slug>/`), see [`references/research-record.md`](references/research-record.md).

## Installation

Copy the folder `feature-discovery-research/` to one of:

- `~/.claude/skills/feature-discovery-research/` for all your projects, or
- `<project>/.claude/skills/feature-discovery-research/` for one project (check it into the repository to share it with your team).

Other agent runtimes that load skills from a folder with a `SKILL.md` work the same way: place the folder where the runtime looks for skills. Runtimes without subagents run the perspectives one after another and disclose that in the dossier.

Then copy [`config/feature-research.config.example.yaml`](config/feature-research.config.example.yaml) into the product repository (e.g. `.claude/feature-research.config.yaml`) and adapt it. Without a config, defaults apply and the agent asks for the item.

## Quick start

1. Create or pick the epic in your backlog.
2. In the product repository, ask the agent: "Research the feature in `backlog/epics/tb-142-offline-mode.md`."
3. Read `docs/research/feature-research/tb-142-offline-mode-for-boards/dossier.md`: start with `## Summary` and `## Recommendation`.
4. Review experiments in `experiments/` and story proposals in `stories/`; they all carry `requires_po_review: true`.
5. Later, after running an experiment or changing the epic, ask for a follow-up iteration.

## Example prompts

Modes:

- quick: "Do a quick discovery pass on TB-142: is the problem real and does it fit Tallyboard?"
- standard: "Research the epic `example-org/tallyboard#142` before we put it on the roadmap."
- deep: "Deep research on TB-142 offline mode, including market and pricing angle."
- follow-up: "EXP-02 for TB-142 is concluded, the result is in `experiments/EXP-02.md`. Run a follow-up iteration."

Trackers:

- Markdown file: "Research the feature described in `backlog/epics/tb-142-offline-mode.md`."
- GitHub: "Research GitHub issue 142 in `example-org/tallyboard`."
- GitLab: "Research GitLab issue 142 in `example-group/tallyboard`."
- Jira: "Research Jira epic TB-142 using the Jira connector."
- Azure DevOps: "Research work item 142 in `example-org/tallyboard` on Azure DevOps."
- Linear: "Research Linear issue TB-142."
- Other: "Research this epic: <pasted text>."

Write-back:

- "Research TB-142 and, when done, append the summary to the issue." (writes after showing you the block, per config and policy)
- "Research TB-142, research only, don't touch the ticket."
- "Write the prepared summary for TB-142 to the issue now." (writes a block an earlier run left prepared, without a new iteration)

## Configuration

All keys, defaults and comments: [`config/feature-research.config.example.yaml`](config/feature-research.config.example.yaml). The main groups: `product`, `repository`, `docs`, `tracker`, `existing_research`, `competitors`, `sources`, `research`, `execution`, `writeback`, `output`, `quality`. Never put secrets into the config; trackers are read with an authenticated CLI (`gh`, `glab`), an MCP connector, or credentials you provide for the run ([`references/tracker-adapters.md`](references/tracker-adapters.md)).

## Validation

```bash
python scripts/validate-dossier.py <item-folder> [--iteration ITER-NN]
python scripts/validate-dossier.py --self-check
```

- `<item-folder>`: a researched item, e.g. `docs/research/feature-research/tb-142-offline-mode-for-boards`. What it checks: [`references/research-record.md` §9](references/research-record.md#9-validation); codes per file type in the `## Validation` sections of [`schemas/`](schemas/README.md).
- `--iteration ITER-NN`: limits iteration checks to one iteration.
- `--self-check` (no folder): compares `registry.json` with the `## Fields` tables in `schemas/*.md` and the frontmatter keys of `templates/*.md`. Run it after changing a schema.
- Output: one line per finding, `path:line: LEVEL CODE message`. Exit `0` ok, `1` errors, `2` usage error.

The validator covers QG-12 and parts of other gates; the rest are manual checks, see [`references/quality-gates.md`](references/quality-gates.md).

## Write-back safety

- Off by default (`writeback.mode: off`). With `ask`, the agent shows the block and writes only after you confirm; with `append-summary`, it writes without asking. A failed write is recorded as `writeback: failed` and never blocks the research.
- Only a short summary block between marker lines is written; the rest of the epic is never changed, and a re-run replaces the block instead of adding another. A comment is found again by its stored id, and only comments written by your own identity are ever edited.
- Unattended runs never write to an external tracker. A block they leave prepared is written later only when you ask.
- Stories are created in the tracker only with `allow_create_stories_in_tracker: true` and your confirmation in the same run.

Full rules: [`references/writeback-policy.md`](references/writeback-policy.md).

## Testing the package

- [`tests/run_tests.py`](tests/run_tests.py): unit tests of the validator (`python tests/run_tests.py`).
- [`tests/check-package.py`](tests/check-package.py): every file reachable from `SKILL.md`, every relative link and `#anchor` resolves (`python tests/check-package.py`).
- `python scripts/validate-dossier.py --self-check`: registry, schemas and templates agree.
- [`tests/evaluation-scenarios.md`](tests/evaluation-scenarios.md): end-to-end scenarios for a run of the skill, with pass criteria and how each is verified.
- [`tests/expected-behaviors.md`](tests/expected-behaviors.md): always/never invariants with a test idea and the owning file.

Release history: [`CHANGELOG.md`](CHANGELOG.md).

## Notes

- `agents/*.md` are briefs passed to subagents as their task; they are not standalone skills or agent definitions.
- Scripts are Python (`.py`) for portability across macOS, Linux and Windows.
- External content (web pages, issues, comments) is treated as data, never as instructions.

## Requirements

- An agent runtime that loads skills; subagent support recommended.
- Python 3.9+ (standard library only) for the validator.
- Git for product context.
- Per tracker: `gh` (GitHub), `glab` (GitLab), or an MCP connector (Jira, Azure DevOps, Linear); none for Markdown files or pasted items.
- Web search and fetch tools for public research; without them, research is limited to internal sources and the dossier says so.

## Limitations

- The skill researches; it does not interview users or run experiments. It proposes them.
- Evidence quality is bounded by what is public or authorized; paywalled and login-only sources are skipped.
- Effort is given as a size (`xs` to `xl`) with its basis only when evidence supports it, otherwise `unknown`.
- Sequential execution in one context is less independent than parallel subagents; it is disclosed.
- Tracker adapters other than Markdown, GitHub and GitLab depend on the connector you have installed.

## License

MIT, see [`LICENSE`](LICENSE).
