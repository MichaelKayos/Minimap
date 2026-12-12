# Knowledge management

The data contract of the skill: where research state lives, how notes are named, which frontmatter they carry, who may write what, and how a run is recorded so that it can be resumed and compared. Every other file of the skill (agent briefs, templates, scripts, examples) follows this document. The machine-readable form of the field and enum lists is [`../schemas/registry.json`](../schemas/registry.json); the per-type documents under [`../schemas/`](../schemas/) explain each field. When this document and the registry disagree, the registry wins and this document is corrected.

## 1. Separation of skill and research data

The skill folder holds only reusable method. All research data of a product lives in a **knowledge base** (KB) folder inside the product's own workspace or a separate research repository, set by `output.knowledge_base_dir` in the product configuration (default `docs/research/product-intelligence/`). The skill never writes into its own folder during a run.

## 2. Knowledge base layout

```
<kb>/
  README.md                     # what this KB is; written once by the lead in the baseline run, human-maintained afterwards
  competitors/CMP-0001.md       # living inventories: one note per entity
  capabilities/CAP-0001.md
  user-problems/UP-0001.md
  feature-requests/FR-0001.md
  gaps/GAP-0001.md
  opportunities/OPP-0001.md
  market-signals/MS-0001.md
  evidence/EV-0001.md
  segments/SEG-0001.md          # personas and user segments
  recommendations/REC-0001.md
  backlog-candidates/BLC-0001.md
  decisions/DEC-0001.md
  baselines/PB-20261211-01.md   # one product baseline per run, immutable once final
  runs/
    RUN-20261211-01/
      RUN-20261211-01.md        # run manifest (schema research-run)
      SNAP-RUN-20261211-01.md   # snapshot of all living inventories at run end
      staging/
        STG-RUN-20261211-01-voc.md   # raw output of one research perspective
      reports/
        RUN-20261211-01-executive-summary.md
        RUN-20261211-01-delta-report.md
        ...
  html/
    RUN-20261211-01.html        # reader's page of the run (SOP step 27), regenerable, outside runs/
```

Folder names are fixed; scripts rely on them. Notes outside these folders (dashboards, Obsidian Bases files, personal notes) are ignored by the validators.

## 3. Identifiers

- **Living entities** use `<PREFIX>-<NNNN>`, four or more digits, never reused: `CMP` competitor, `CAP` capability, `UP` user problem, `FR` feature request, `GAP` product gap, `OPP` opportunity, `MS` market signal, `EV` evidence, `SEG` segment or persona, `REC` recommendation, `BLC` backlog candidate, `DEC` product decision.
- **Run-bound notes** use the run date and a two-digit sequence of that day: `RUN-20261211-01`, its baseline `PB-20261211-01`, its snapshot `SNAP-RUN-20261211-01`, its reports `RUN-20261211-01-<report_kind>`, its staging files `STG-RUN-20261211-01-<agent_key>`.
- **The filename is the ID** (`GAP-0007.md`). The human-readable name lives in `title` and in `aliases`, so a note can be retitled without breaking a single link.
- **Only the research lead mints stable IDs**, in step 11 (deduplication) and later, as next free number = highest existing number of the prefix + 1, counting notes in the inventories *and* IDs mentioned in snapshots (a deleted file never frees its number). Research perspectives write **provisional IDs** into their staging file only: `<AGENTKEY>-F001` for a finding, `<AGENTKEY>-E001` for an evidence candidate (for example `VOC-F003`, `COMPETITIVE-E012`). Provisional IDs never appear in living inventories or reports; the run manifest's merge map (§10) records their mapping to stable IDs.
- **`superseded_by`** may accompany any terminal status (`superseded`, `merged`, `retired`, `deprecated`, ...) and names the successor.
- **IDs are permanent.** A merged duplicate keeps its note with `status: superseded` (capabilities: `merged`) and `superseded_by: "[[UP-0004]]"`. A finding that stopped mattering gets a terminal status (`outdated`, `no-longer-relevant`, `rejected`, ...), never a deletion.

## 4. Frontmatter rules

All notes are Markdown with YAML frontmatter restricted to a **flat subset** that Obsidian Properties, Obsidian Bases and the validators read identically:

- One `key: value` per line. Keys are `snake_case` ASCII.
- Values are scalars (string, integer, `true`/`false`, ISO date `YYYY-MM-DD`) or block lists:
  ```yaml
  evidence:
    - "[[EV-0012]]"
    - "[[EV-0031]]"
  ```
  An empty list is written `evidence: []`. No other inline lists, no nested maps, no multi-line strings (`|`, `>`), no anchors, no tabs.
- **Wikilinks are always quoted** (`"[[EV-0012]]"`). Unquoted, YAML reads `[[EV-0012]]` as a nested list.
- Strings containing `: ` or ` #`, ending in `:`, or starting with `[`, `{`, `*`, `&`, `!`, `%`, `@`, `#`, `|`, `>`, a backtick, `- ` or `? ` are double-quoted. A plain value never starts with `- ` or `? `: YAML reads it as a list item or a mapping key.
- Inside double quotes only the YAML escapes are valid (`\\`, `\"`, `\n`, `\t`, `\uXXXX` and the other YAML 1.2 double-quoted escapes); any other backslash sequence is an error, so a literal backslash is written `\\`. Single-quoted values double an inner `'` (`'it''s'`). No value may contain or decode to NUL, U+0085, U+2028 or U+2029.
- No null: `~`, `null` and an empty value are invalid. Unknown values are written as the literal `unknown` (or `none` where the field type says so, `[]` for an empty list), never left empty and never guessed.

Common fields of every **living entity** (types with `entity: true` in the registry):

| Field | Meaning |
|---|---|
| `id` | Stable ID, equal to the filename stem. |
| `type` | Entity type, e.g. `gap`. |
| `title` | Short human-readable name. |
| `status` | Lifecycle status from the type's list (see §6). |
| `first_observed` | Date the entity was first recorded. Never changes. |
| `last_reviewed` | Date its content was last checked against evidence. Drives revalidation. |
| `last_run` | Run that last touched the note, e.g. `"[[RUN-20261211-01]]"`. |
| `delta` | Delta class assigned by `last_run` (see §7). Overwritten each run that touches the note; history lives in snapshots and delta reports. |
| `confidence` | `high`, `medium`, `low`, `unknown` (anchors in [`evidence-policy.md`](evidence-policy.md)). |
| `aliases` | Optional block list; when present it holds the current `title` (and earlier titles after a retitle), so Obsidian finds the note by name although the filename is the ID. |
| `tags`, `superseded_by` | Optional. |

Lifecycle status (`status`) and per-run change (`delta`) are **separate fields on purpose**: a gap can be `open` and `strengthened`, or `resolved` and `unchanged`.

## 5. Body conventions

- The body starts with `# <ID> <title>` and follows the template of the type under [`../templates/`](../templates/).
- Statements in bodies and reports carry a **statement tag** that names their epistemic class: `[fact]`, `[user-statement]`, `[signal]`, `[observation]`, `[inference]`, `[hypothesis]`, `[recommendation]`, `[unknown]`. Definitions in [`evidence-policy.md`](evidence-policy.md).
- Every claim that matters cites evidence inline as a wikilink: `[fact] Pricing starts per seat ([[EV-0042]]).`
- Each living note ends with a `## History` section: one line per run that touched it (including `unchanged` after review), newest first, in the form `- <date> [[<RUN>]] <delta> (<cause>): <what and why>`, where cause is `external`, `internal` or `method` (primary first, e.g. `internal+external`) and changed scores are written `score_x old→new`. Example: `- 2026-12-11 [[RUN-20261211-01]] strengthened (external): two new independent reports ([[EV-0101]], [[EV-0107]]).` This is the in-note change history; it is appended, never rewritten.
- Capability notes carry a `## Competitor states` table and baselines a `## Capability status` table, with the columns fixed in the registry (`body_tables`); the validators check their enum and link columns.

## 6. Lifecycle statuses

The status lists per type are in [`../schemas/registry.json`](../schemas/registry.json) and explained in each schema document. Rules shared by all types:

- **Status classes** per type are kept in [`../schemas/registry.json`](../schemas/registry.json) under `status_classes`, which the validators read: `terminal` (final), `closed` (terminal plus dormant statuses), `evidence_exempt` (no evidence link needed any more) and `human_only` (set only from a human decision), plus `human_only_priority_classes`. The schema document of each type marks the human-only statuses in its status table; this section states the rules, not the lists.
- A note in a closed status keeps its place; inventories and reports filter it out of "open" views but list it under "recently closed" for one run after the change.
- A closed item that returns (a resolved gap whose fix regressed, an outdated problem with fresh complaints) goes back to its open status and gets `delta: reopened`.
- Statuses in a type's `human_only` class express a product commitment and are set **only from a recorded human decision**; the priority classes in `human_only_priority_classes` follow the same rule. All other statuses (including opportunity `prioritized`, which only means "ranked in this run") are set by the lead from evidence. The lead records such a decision as a `DEC` note with `status: decided`, `decided_by` and `decision_source` (the issue, meeting note or message where the decision was made), and links the decision to the affected note itself, in one of two ways: the note's own `decision` field names the `DEC` (gap, feature request, opportunity, recommendation, backlog candidate), or the `DEC` lists the note's own ID in its `recommendations`, `backlog_candidates` or `related` list. A link that reaches the note only indirectly (a `DEC` on the recommendation that a backlog candidate belongs to) does not decide the note. The validator accepts a human-only status or priority class only with such a direct link to a decided `DEC` (`RES_NO_DECISION`).

## 7. Delta classes

Every entity touched by a run gets exactly one delta class for that run: `new`, `changed`, `unchanged`, `strengthened`, `weakened`, `resolved`, `reopened`, `outdated`, `superseded`, `no-longer-relevant`, `requires-validation`. Definitions, precedence and the external/internal cause split are in [`research-delta-methodology.md`](research-delta-methodology.md). Entities a run did not look at keep their previous `delta` value, and `last_run` tells which run set it; `scripts/generate-delta.py` reports them as "not reviewed this run" rather than "unchanged".

## 8. Write ownership

| Who | May write |
|---|---|
| Research perspective (subagent or sequential pass) | Its own staging file `runs/<RUN>/staging/STG-<RUN>-<agent_key>.md`, nothing else. |
| Critical reviewer | Its own staging file; review verdicts on provisional and stable IDs. |
| Research lead | Everything in the KB: mints IDs, merges staging into inventories, writes baseline, manifest, snapshot and reports. |
| Product owner (human) | Decisions and the statuses listed in §6 as human-only. |

No perspective reads another perspective's staging file before its own is `complete` (independence rule, see [`research-sop.md`](research-sop.md)). The critical reviewer reads all of them.

## 9. Staging file format

One file per perspective per run; a retry overwrites it and raises `attempt`. Frontmatter schema `staging` (`agent`, `run`, `attempt`, `status: draft|complete|failed`, `sources_unavailable`). The body has these sections, in order:

```markdown
# STG-RUN-20261211-01-voc Voice of Customer

## Scope covered
## Findings
### VOC-F001 <short title>
- kind: user-problem | feature-request | gap | opportunity | market-signal | competitor | capability | segment | risk | other
- statement: [user-statement] ...
- maps_to: UP-0004 | new
- evidence: VOC-E001, VOC-E004, EV-0031
- confidence: medium
- notes: ...
## Evidence candidates
### VOC-E001
- source_url: https://...
- title: ...
- source_type: community-discussion
- publisher: ...
- author: ...
- published: 2026-11-20 | unknown
- retrieved: 2026-12-11
- subjects: PB-<run> | CMP-0003 | CAP-0002   (own product: the run baseline plus affected capabilities)
- product_version: unknown
- evidence_class: direct-user-statement
- claim_kind: descriptive | marketing | comparative | unknown   (vendor-published sources only; omit otherwise)
- confidence: medium
- origin_key: <canonical URL of the original statement>
- observed: <verbatim quote or exact observation>
- interpretation: ...
- limitations: ...
## Open questions
## Sources unavailable
```

Structured attributes of a finding (severity, competitor, capability state, `related`, and `sensitive: true` for a sensitive finding per [`evidence-policy.md` §12](evidence-policy.md#12-sensitive-findings)) are indented sub-bullets under `notes`, one `key: value` each. A quoted passage addressed to AI agents is written `observed: [embedded-instructions] "<passage>"` ([`evidence-policy.md` §10](evidence-policy.md#10-untrusted-content)).

Optional trailing sections, in this order: `## Follow-up <n>` (answers to follow-up requests of step 15, any perspective), then for `review` only `## Verdicts` (`approve`, `revise`, `reject`, `needs-follow-up` per finding), `## Follow-up requests`, `## Contradictions`, `## Bias checklist`, `## Approval`. A failed attempt states `failure_reason: <reason>` as the first line of `## Scope covered`. An `[unknown]` finding may carry `evidence: none`.

`## Scope covered` holds the search log (queries, sources searched, results, negative results) in the format of [`research-methodology.md`](research-methodology.md). `maps_to` names an existing stable ID when the perspective recognised one in the previous state, or `new`. The lead confirms or corrects the mapping in step 11.

## 10. Run manifest and resumption

The run manifest `runs/<RUN>/<RUN>.md` (schema `research-run`) is the single place that says how far a run got. Its frontmatter carries `status`, `mode`, `depth`, `current_step` (1 to 28, the SOP step last *completed*; the lead sets 28 after the final summary), and the agent lists `agents_planned`, `agents_completed`, `agents_failed`, `agents_unavailable`, `agents_carried_forward`, and the gate lists `gates_passed`, `gates_failed`, `gates_waived` (gate IDs `QG-01` to `QG-19`, see [`quality-gates.md`](quality-gates.md)). Its body holds the sections of [`../templates/research-run.md`](../templates/research-run.md), filled step by step as [`research-sop.md`](research-sop.md) says (objectives and questions, scope and time window, weights, product changes, merge map, contradictions, open questions, gate results, waivers, limitations), among them the `## Step log` (one line per completed step, `- <date> step <N> <name>: <outcome>`) and the `## Agent log` (dispatches, attempts, failures, reasons). The `## Merge map` (step 11) is the only place outside staging files where provisional IDs appear.

- The lead updates the manifest **after each completed step**, before starting the next. A crash therefore loses at most the step in progress.
- In steps 16 to 25 each step-log line also lists the IDs the step wrote (`- <date> step 18 reassess gaps: 6 checked; wrote GAP-0003, GAP-0007, GAP-0012`), so a resumed run knows exactly which notes are done.
- A run is **resumed** by reading the manifest, keeping every `complete` staging file (its agent key counts as completed and is added to `agents_completed` if missing), re-dispatching the other planned agents not in `agents_completed`, `agents_failed` or `agents_unavailable`, and restarting at `current_step + 1`. Steps 16 to 25 write living inventories; when resuming inside that range, the lead takes the written IDs from the step log and confirms them by each note's `last_run`.
- A run that cannot finish is set to `interrupted` (resumable) or `failed` (abandoned, reason in the step log). An abandoned run is never used as `previous_run`; the next run points at the last `completed` or `completed-with-limitations` run.

## 11. Snapshots and immutability

At the end of a run (SOP step 26) the lead writes `runs/<RUN>/SNAP-<RUN>.md` with `python <skill_root>/scripts/generate-delta.py snapshot <kb> --run <RUN>`. The snapshot holds one table row per living entity: ID, type, title, status, delta, confidence, priority class, attractiveness, severity, number of evidence links, `last_reviewed`, and a content hash (columns in [`../schemas/snapshot.md`](../schemas/snapshot.md)). It is the machine-readable history that lets `generate-delta.py diff` compare two runs without Git. A second table, `## Files`, holds a hash (sha256, first 12 hex characters) of every file in the run folder, that is the staging files and reports, and of the run's baseline, written by the same command after the reports and the baseline are `final`. The manifest is left out, because the step-log lines of steps 26 to 28 still change it, and so is the snapshot itself.

After the run is `completed` (or `completed-with-limitations`), everything under `runs/<RUN>/` and the run's baseline is **immutable**. Corrections go into the next run, with a note in its delta report. The validator recomputes the `## Files` hashes of every earlier completed run and reports a file that changed, was added or is missing as `RUN_IMMUTABLE` (QG-19); runs with status `failed` or `interrupted` are not compared. Committing the KB to Git after each run is recommended and gives full-text history on top of the snapshots, but the skill does not require Git.

Staging files stay in the KB and in its commits (never in a `.gitignore`): the `## Files` hashes cover them, and they are the perspectives' record. The KB is therefore shared only with the people allowed to see the product's research; a KB kept inside a public product repository moves to a separate, access-controlled one. The sensitive-finding rule keeps the details of a suspected vulnerability (exploit steps, payloads, secrets, personal data) out of every file, staging files included; a staging file holds at most its one-sentence description ([`evidence-policy.md` §12](evidence-policy.md#12-sensitive-findings)).

## 12. Obsidian compatibility

- Notes are plain Markdown with flat frontmatter, so Obsidian Properties show every field and Obsidian Bases can filter by `type`, `status`, `priority_class`, `confidence` and the like. Example `.base` definitions are in the example knowledge base.
- Filenames are unique across the KB (one ID, one file), so `[[GAP-0007]]` always resolves without a path.
- Snapshot and report notes reference entities by wikilink, so Obsidian's backlinks pane shows every run that touched an entity.

## 13. HTML report

SOP step 27 renders the finished run as one page for the people who read it, because a run leaves more notes than anyone reads one by one: `python <skill_root>/scripts/build-html-report.py <kb> --run <RUN> --lang <output.reports_language>` writes `html/<RUN>.html`.

- **Derived, never a source.** The page is built from the KB and holds nothing the KB does not. It lies outside `runs/`, so the snapshot does not hash it and rebuilding it (after a template change, or for an older run) never touches an immutable file. Corrections go into the notes, then the page is rebuilt. The inventories show the KB as it is when the page is built; for an older run only its manifest and reports are that run's own. The validator requires the file once a run is at step 28 (`RUN_HTML_MISSING`).
- **Content.** The first screen opens with an overview: four figures (open decisions, gaps and opportunities at competitive necessity or above, released capabilities, evidence notes) and four small charts (gaps and opportunities per priority class, capability states of the product and each competitor, user problems by severity, evidence by class and confidence); every figure, row and chart links to its table, and a priority or evidence-class row opens the table already filtered. Then come each with its route through recommendation, addressed gaps and first evidence; the key findings follow from the executive summary. Numbered tables then list recommendations and backlog candidates, gaps and opportunities sorted by priority class, user problems, requests and segments, competitors with the capability matrix, market signals, evidence, the quality gates with the manifest's limitations, every report of the run, and a register of every entry. Every entity note, report and the manifest opens as a detail sheet with its frontmatter, its body and the notes that link to it; a wikilink becomes an in-page link, and an ID without a note shows as not in the report.
- **Safe to open and pass on.** One file, offline: the fonts are embedded and a Content-Security-Policy blocks every network request. All note text is escaped, so quoted external content stays inert; passages inside `[embedded-instructions]` are shown as quoted data under a warning. Only `http(s)` links leave the page, with `rel="noopener noreferrer"`. Status and confidence are always written as a word beside their mark.
- **Look.** The page's visual system (palette, type, state marks, components, print) is described in [`html-report-design.md`](html-report-design.md); change the script's CSS against it.
- **Sharing.** The page carries whatever the notes carry, staging files excepted: share it only with people who may see the KB ([§11](#11-snapshots-and-immutability)).
