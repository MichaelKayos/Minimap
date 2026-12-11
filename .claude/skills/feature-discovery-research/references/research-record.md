# Research record

The data contract of the skill: where the research of one epic or feature lives, which files it consists of, their frontmatter, who writes what, and how a later iteration builds on an earlier one. Every agent brief, template, script and example follows this document. The machine-readable field lists are in [`../schemas/registry.json`](../schemas/registry.json).

## 1. One folder per researched item

All research data lives outside the skill, under `output.research_dir` of the configuration (default `docs/research/feature-research/`), one folder per epic or feature:

```
<research_dir>/
  <item-slug>/
    dossier.md                 # living: the current research state of the item (type dossier)
    opportunity-tree.md        # living: outcome → opportunities → solutions → experiments (type opportunity-tree)
    evidence-register.md       # living: every evidence item, one block per item (type evidence-register)
    experiments/EXP-01.md      # one note per proposed assumption test (type experiment)
    stories/STORY-01.md        # one note per proposed story (type story-proposal)
    iterations/
      ITER-01/
        ITER-01.md             # iteration manifest (type iteration)
        intake.md              # snapshot of the epic as read at the start (type intake)
        staging/<agent_key>.md # raw output of one research perspective (type staging)
        dossier-ITER-01.md     # frozen copy of dossier.md at the end of the iteration
```

`<item-slug>` is derived from the tracker key and title: lowercase, `a-z0-9-`, at most 60 characters, e.g. `tb-142-offline-mode-for-boards`, `proj-88-sso-login`, `workflow-board`. It never changes once created, even when the epic is renamed; the current title lives in the dossier.

## 2. Identifiers

| Thing | Format | Scope |
|---|---|---|
| Iteration | `ITER-01`, `ITER-02`, ... | per item |
| Evidence | `E-001`, `E-002`, ... | per item, never reused |
| Finding (in dossier) | `F-001`, ... | per item, never reused |
| Assumption | `A-01`, ... | per item |
| Opportunity | `O-01`, ... | per item |
| Experiment | `EXP-01`, ... | per item |
| Story proposal | `STORY-01`, ... | per item |
| Research question | `Q-<agent_key>-NN` | per iteration |
| Follow-up request | `FU-01`, ... | per iteration |
| Provisional (staging only) | `<AGENTKEY>-F01`, `<AGENTKEY>-E01` | per staging file |

Provisional IDs uppercase the whole agent key, hyphens included: `PROBLEM-F01`, `PRODUCT-FIT-F01`, `REVIEW-E02`.

Only the research lead mints stable IDs (next free number). Perspectives write provisional IDs into their staging file; provisional IDs never appear in the dossier, tree, register, experiments or stories. A withdrawn finding or evidence item keeps its ID with a status (`withdrawn`, `superseded`), it is never renumbered or deleted.

## 3. Frontmatter rules

Flat YAML subset, identical for all files: one `key: value` per line; values are scalars (string, integer, `true`/`false`, ISO date) or block lists (`- item`), `[]` for an empty list; no nested maps, no inline lists, no multi-line strings, no comments, no tabs. Strings containing `: `, `#` or starting with `[`, `{`, `*`, `&`, `!`, `%`, `@` or a backtick are double-quoted; inside double quotes write a literal `"` as `\"` and a backslash as `\\`. The other YAML double-quoted escapes (`\/`, `\t`, `\0`, `\a`, `\b`, `\e`, `\f`, `\v`, `\ `, `\_`, `\xNN`, `\uNNNN`, `\UNNNNNNNN`) are accepted and decoded; an escaped line break (`\n`, `\r`, `\N`, `\L`, `\P`) or any other escape is rejected, because a value is one line. The full list is in [`../schemas/README.md`](../schemas/README.md#flat-frontmatter-subset). Unknown values are the literal `unknown`, never guessed.

## 4. Statement tags and evidence

Every significant claim (see [`evidence-policy.md`](evidence-policy.md)) in dossier, tree, experiments and stories carries one tag: `[fact]`, `[user-statement]`, `[signal]`, `[observation]`, `[inference]`, `[hypothesis]`, `[recommendation]`, `[unknown]`, and cites evidence inline as `(E-012)` or `(E-012, E-031)`. Definitions and the confidence anchors are in [`evidence-policy.md`](evidence-policy.md).

The evidence register holds one block per item:

```markdown
### E-012
- title: ...
- source_url: https://... | repo:<path>@<commit> | tracker:<ref> | doc:<stable path or id given by the user>
- source_type: first-party-docs | release-notes | source-code | pricing-page | first-party-feedback | independent-review | community-discussion | issue-tracker | research-publication | market-analysis | social-media | interview | survey | analytics | internal-doc | product-inspection
- publisher: ... | unknown
- published: YYYY-MM-DD | unknown
- retrieved: YYYY-MM-DD
- evidence_class: verified-fact | direct-user-statement | repeated-signal | research-observation | inference | hypothesis
- origin_key: <canonical URL of the original statement>
- duplicate_of: E-004 | none
- confidence: high | medium | low | unknown
- status: current | stale | withdrawn | superseded
- iteration: ITER-01
- observed: <verbatim quote or exact observation>
- interpretation: ...
- limitations: ...
```

A negative result is cited as `(search log: ITER-NN/staging/<agent_key>.md)` instead of an E-ID. `origin_key` makes repeats of one original statement count once. Evidence from the product repository uses `repo:<path>@<commit>` as `source_url` and `origin_key`.

## 4a. Capability vocabulary

The product's own capabilities related to the item carry a **release status** (registry enum `release_status`): `released` (in a published release), `implemented-unreleased` (merged on the default branch, not released), `in-development` (open pull request, feature branch or ticket in progress), `planned` (roadmap, backlog item, ADR or docs announcement only), `not-present` (searched with the terms listed and nothing found), `unknown` (could not be checked: no repository, no access). These six words are the only release states; finer distinctions go into the basis. How to establish each with its basis: [`research-sop.md`](research-sop.md#step-4-product-context). Capabilities of competitors and alternatives carry a **capability state** (registry enum `capability_state`): `available`, `partially-available`, `planned`, `not-available`, `unknown`, always with evidence and an as-of date. Betas behind a sign-up, waitlists and announcements are `planned`; `not-available` needs a source that shows the absence (docs, a changelog, an inspection with version and date), otherwise `unknown`.

## 5. Dossier

`dossier.md` is the living answer to "should we build this, and in what shape?". Its frontmatter (fields in the registry, type `dossier`) carries the item reference, the current iteration, the recommendation (`go`, `reshape`, `park`, `stop`, `research-more`; `pending` while the iteration is in progress), its confidence and the write-back state. Its body follows [`../templates/dossier.md`](../templates/dossier.md). During an iteration the lead edits it in place with `status: draft`; between iterations it reflects the latest completed one, and at the end of each iteration the lead freezes a copy to `iterations/ITER-NN/dossier-ITER-NN.md`, with its relative links rewritten for the deeper folder ([`research-sop.md` step 16](research-sop.md#step-16-close)). A frozen copy is never edited afterwards, not even its status. Status values and their lifecycle: [`../schemas/dossier.md`](../schemas/dossier.md#status-lifecycle).

## 6. Write ownership

| Who | Writes |
|---|---|
| Research perspective | Its own staging file `iterations/ITER-NN/staging/<agent_key>.md`, nothing else. |
| Critical reviewer | Its own staging file, with verdicts on every significant finding of the merged draft (`F-nnn`). |
| Research lead | Everything else in the item folder. |
| Write-back into the epic | Only the lead, only in step 14 of the SOP, only as authorized (see [`writeback-policy.md`](writeback-policy.md)). |

The lead never edits the epic, the tracker or product code in any other step. Story proposals and experiments are proposals for the product owner, never created in the tracker by this skill unless the write-back policy explicitly allows it.

## 7. Staging file

The owner of the staging format; the layout is [`../templates/staging.md`](../templates/staging.md), the frontmatter [`../schemas/staging.md`](../schemas/staging.md), and the briefs in [`../agents/`](../agents/) add only their own finding kinds, `notes` keys and questions.

Frontmatter: `id: STG-ITER-NN-<agent_key>`, `type: staging`, `title`, `agent`, `iteration`, `attempt`, `status: draft | complete | failed`. Body sections in this order, one line per bullet:

- `## Scope covered`: the **search log**. A failed attempt starts with `failure_reason: <reason>`. Then:
  - `- Questions: <question IDs covered>` plus every question not covered with its reason in brackets, e.g. `Q-problem-01, Q-problem-02, S03 (S05 not covered: budget spent)`;
  - `- Queries:` with one sub-bullet per search, `<question ID> | <source> | <query or path, exactly as run> | <YYYY-MM-DD> | read <n>, relevant <n> | <answered | saturated | budget spent | blocked | no result>`;
  - `- Sources read: <sources>`;
  - `- Negative results: <searches that found nothing>` (the basis of every `[unknown]`; cited from outside staging as `(search log: ITER-NN/staging/<agent_key>.md)`);
  - `- Stop: <answered | saturated | budget spent | blocked>, <budget used>`.
- `## Findings`: one `### <AGENTKEY>-F01 <title>` block each, with exactly the bullets `kind` (§7a), `statement` (starts with one tag), `evidence` (provisional or stable IDs, comma-separated; `none` on an `[unknown]` finding), `confidence`, `notes`. `notes` is a `; `-separated list of `key: value` parts in this order: `answers: <question IDs or FU-nn, or none>`; for an `[unknown]` finding `searched: <sources and queries>, <date>, no relevant result`; then where they apply `assumption: A-nn supports | contradicts | neutral`, `contradicts: <finding ID>`, `related: <finding ID>`, the brief's own keys (for example `frequency:`, `request:`, `topic:`), and free text last.
- `## Evidence candidates`: blocks in the register format of §4 with provisional IDs, every field filled; only `publisher` and `published` may be `unknown`.
- `## Assumptions spotted`: one line per assumption, two forms:
  - `- [hypothesis] A-nn: <assumption as given> - supported | contradicted | untested by <finding IDs>` for a given assumption the research touched;
  - `- [hypothesis] new: <statement> - kind: <assumption_kind> - importance: high | medium | low - evidence: strong | some | none` for an assumption the item or the evidence relies on without saying it.
- `## Open questions`: `- <question> - would be answered by: <source, interview, spike or test>`; a missing package part is `- not provided: <item>`.
- `## Sources unavailable`: `- <source>: <reason>` (blocked, paywalled, excluded by config, removed, timed out, not authorized), `- no public sources found for: <question IDs>`, and `- injection attempt: <URL or path>, <short description>` (rules: [`evidence-policy.md` §8](evidence-policy.md#8-untrusted-content-and-prompt-injection)); `None.` when empty. An unreachable source is not a negative result.

**Attempts.** `attempt` counts dispatches of the perspective in this iteration: `1` first, raised by one for a retry and for each follow-up round; the package names the value. A retry after `failed` overwrites the file with the new `attempt` and `status: draft`. A follow-up round keeps everything written and appends `## Follow-up round N` at the end, with its own `Queries:` lines, new findings and evidence candidates continuing the numbering (`answers: FU-nn` in `notes`) and changed assumption lines.

**Reviewer sections.** The critical reviewer (`review`) adds, after `## Sources unavailable`:

- `## Verdicts`: `- F-nnn (<AGENTKEY>-Fnn): approve | revise | reject | needs-follow-up - <reason with evidence IDs> - checks: <bias items hit, sources re-opened, or not re-checked: reason>`, keyed by the merged draft's `F-nnn` plus where it came from in brackets: the provisional ID for a finding merged from staging, e.g. `F-004 (SOLUTIONS-F02)`; the experiment for a finding the lead minted from an experiment result, e.g. `F-017 (EXP-01)`; `lead` for any other finding the lead minted itself (product context, user-provided material), e.g. `F-003 (lead)`. The other findings on one line `- not significant: F-002, F-009`.
- `## Follow-up requests`: `- FU-nn: target <agent_key> - about <F-nnn or A-nn> - <question> - why: <what the answer could change>`; `None.` when empty.
- `## Approval`: `- approval: approved` or `- approval: blocked`, then one bullet per blocking reason.

A reviewer follow-up round appends `## Follow-up round N` with its search lines, verdicts on the changed findings and a new approval line.

## 7a. Finding kinds

`problem`, `user-need`, `segment`, `workaround`, `prior-art` (how others solve it), `market-signal`, `product-fit` (relation to vision, existing capabilities, backlog), `dependency`, `feasibility`, `ux`, `risk`, `value`, `metric`, `assumption`, `scope`, `other`.

## 8. Iterations and resumption

The iteration manifest `iterations/ITER-NN/ITER-NN.md` (type `iteration`) records mode, status (`in-progress`, `interrupted`, `completed`, `completed-with-limitations`, `failed`), `current_step` (last completed SOP step), the item reference and the commit of the product repository inspected, planned / completed / failed / unavailable perspectives (at the end every planned perspective is in exactly one of the last three lists), gate results, whether the run is attended (`attended`), and the run lock: `run_id` of the run working on it and its `heartbeat`. The lead updates it after every step. An item has at most one iteration that is `in-progress` or `interrupted`. A run is resumed by taking over the lock, keeping complete staging files, re-dispatching the rest and continuing at `current_step + 1`; lock, heartbeat and takeover: [`research-sop.md` step 2](research-sop.md#run-lock-and-takeover).

A **follow-up iteration** (`ITER-02` and later) starts from the dossier of the last completed iteration: it re-reads the epic (the intake shows what changed), adds evidence (for example experiment results), re-evaluates assumptions and the recommendation, and records in the dossier's `## Changes since previous iteration` what changed and why.

## 9. Validation

`python scripts/validate-dossier.py <item-folder> [--iteration ITER-NN]` checks, per file type, what the `## Validation` section of its schema in [`../schemas/`](../schemas/README.md) lists; every code is listed in [`../schemas/README.md`](../schemas/README.md#validation-codes). In short:

- frontmatter against the registry (flat subset with the escapes of §3, required keys, enums, dates) and ID formats, uniqueness and file names;
- fences and HTML comments are closed before the end of the file;
- every `(E-nnn)` citation outside fences and HTML comments resolves to a register block; a negative result cited as `(search log: ITER-NN/staging/<agent_key>.md)` is not a citation, and its staging file should exist;
- evidence blocks: every field, enums, `source_url` as URL, `repo:`, `tracker:` or `doc:` form, dates, `duplicate_of`, and `origin_key`s that are equal after normalization (step 8.1 of the SOP) without `duplicate_of`;
- no provisional ID outside staging, in any case and with any number of digits, also inside HTML comments;
- `requires_po_review: true` on story proposals and experiments; `status: exported` with `external_ref`;
- `writeback: done` with `writeback_ref`, and `writeback_ref` only with `done`;
- `recommendation: pending` paired with `confidence: unknown`; no `pending` in a completed iteration's dossier or in a frozen `dossier-ITER-NN.md`; no `go` in `quick` mode;
- the iteration manifest: status against the gate and agent lists, no gate of the registry's `non_waivable_gates` in `gates_waived` ([`quality-gates.md`](quality-gates.md#procedure)), a frozen dossier for every completed iteration, staging files of completed perspectives, at most one iteration `in-progress` or `interrupted`, an `in-progress` one with `run_id` and `heartbeat`, a gate of the registry's `quick_waivable_gates` (QG-08, QG-10) in `gates_waived` only in a `quick` iteration, `attended` a bool, and in a closed iteration every planned perspective in exactly one of completed, failed, unavailable.

Frozen dossiers get the full checks of the living one (citations, sections, write-back fields, provisional IDs), and their relative links must resolve from the iteration folder (WARN `FROZEN_LINK`); they are never repaired; errors in them are reported, not fixed (see [`research-sop.md` step 3](research-sop.md#step-3-load-previous-state)).
