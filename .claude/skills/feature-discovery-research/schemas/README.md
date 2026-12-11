# Schemas

Frontmatter fields of every file type of a research item. [`registry.json`](registry.json) is the machine-readable source; each schema document mirrors one registry type and adds meaning, status lifecycle, validation and an example. Folder layout, IDs and write ownership: [`../references/research-record.md`](../references/research-record.md). Body sections: [`../templates/`](../templates/README.md).

| Type | Schema | File in the item folder |
|---|---|---|
| `dossier` | [`dossier.md`](dossier.md) | `dossier.md`, frozen `iterations/ITER-NN/dossier-ITER-NN.md` |
| `opportunity-tree` | [`opportunity-tree.md`](opportunity-tree.md) | `opportunity-tree.md` |
| `evidence-register` | [`evidence-register.md`](evidence-register.md) | `evidence-register.md` (also the evidence block format) |
| `experiment` | [`experiment.md`](experiment.md) | `experiments/EXP-nn.md` |
| `story-proposal` | [`story-proposal.md`](story-proposal.md) | `stories/STORY-nn.md` |
| `iteration` | [`iteration.md`](iteration.md) | `iterations/ITER-NN/ITER-NN.md` |
| `intake` | [`intake.md`](intake.md) | `iterations/ITER-NN/intake.md` |
| `staging` | [`staging.md`](staging.md) | `iterations/ITER-NN/staging/<agent_key>.md` |

## Field types

The `Type` column of every `## Fields` table uses the registry's `field_types`:

| Type | Value |
|---|---|
| `string` | Non-empty scalar text; the literal `unknown` when not known. |
| `int` | Non-negative integer, unquoted. |
| `date` | ISO date `YYYY-MM-DD`. |
| `date-or-none` | ISO date or the literal `none`. |
| `bool` | `true` or `false`, unquoted. |
| `string-list` | Block list of scalars (`- item` lines under the key); `[]` when empty. |
| `status` | One value of the type's status list. |
| `enum:<name>` | One value of `enums.<name>` in the registry. |

## Flat frontmatter subset

The rules are in [`../references/research-record.md`](../references/research-record.md#3-frontmatter-rules); the validator enforces them strictly. In short: the file starts with `---`, one `key: value` per line, a closing `---`; block lists only; no nested maps, inline lists other than `[]`, multi-line strings, comments or tabs; double-quote strings that contain `: ` or `#` or start with `[`, `{`, `*`, `&`, `!`, `%`, `@` or a backtick. Inside double quotes only YAML escapes are allowed and decoded (`\"`, `\\`, `\/`, `\t`, `\0`, `\a`, `\b`, `\e`, `\f`, `\v`, `\ `, `\_`, `\xNN`, `\uNNNN`, `\UNNNNNNNN`); any other escape, and an escaped line break (`\n`, `\r`, `\N`, `\L`, `\P`), is `FM_PARSE`. A Windows path is written with `\\` or with forward slashes.

Every file the validator reads may also report `FILE_READ` (unreadable) and `FENCE_UNCLOSED` (a code fence or HTML comment open at the end of the file); the codes are listed under [Validation codes](#validation-codes).

## Validation codes

Every code `python scripts/validate-dossier.py` reports, as `path:line: LEVEL CODE message`. An ERROR makes the exit code 1; a WARN does not. The schema documents' `## Validation` sections say which codes apply to which file. `--self-check` fails when a code the script can emit is missing here.

| Code | Level | Meaning |
|---|---|---|
| `FILE_READ` | ERROR | The file cannot be read (permissions, not UTF-8). |
| `FILE_MISSING` | ERROR | A required file or folder is missing: `dossier.md`, `opportunity-tree.md`, `evidence-register.md`, an `iterations/ITER-NN` folder, a manifest, `intake.md`, or the folder named by `--iteration`. |
| `FENCE_UNCLOSED` | ERROR | A code fence or HTML comment is still open at the end of the file; everything after it would escape the citation and provisional-ID checks. A fence closes only with a line of the same character, at least as many as it opened with, and nothing else. |
| `FM_PARSE` | ERROR | The frontmatter breaks the flat subset: no `---` block, nested map, inline list, multi-line string, comment, tab, duplicate key, unquoted `: ` or `#`, an escape that is not a YAML double-quoted escape, or an escaped line break. |
| `FM_MISSING` | ERROR | A required key of the type is missing. |
| `FM_UNKNOWN_KEY` | WARN | A key that is not a field of the type. |
| `FM_TYPE` | ERROR | `type` is not the type expected for the file's place. |
| `FM_ENUM` | ERROR | A `status` or `enum:<name>` value outside its list. |
| `FM_VALUE` | ERROR | A value that does not fit its field type: empty string, date, integer, bool, block list; `heartbeat` not an ISO date-time with zone. |
| `ID_FORMAT` | ERROR, WARN | An ID does not match its pattern (`id`, `iteration`, F-nnn, A-nn, O-nn, E-nnn, list items); WARN for a folder or staging file name that is not ITER-NN or an agent key. |
| `ID_MISMATCH` | ERROR | An ID differs from its file or folder: EXP/STORY file name, `INTAKE-ITER-NN`, `STG-ITER-NN-<agent>`, `agent`, staging `iteration`, manifest `id`, or a frozen dossier whose `iteration` is not its folder. |
| `ID_DUPLICATE` | ERROR | An F-nnn, A-nn, O-nn or E-nnn defined twice. |
| `CITE_UNRESOLVED` | ERROR | An `E-nnn` outside fences and HTML comments has no block in `evidence-register.md`. |
| `PROVISIONAL_LEAK` | ERROR | A provisional ID (`PROBLEM-F01`, also lower or mixed case for agent keys, any number of digits, also inside HTML comments) outside `iterations/*/staging/`. |
| `REF_UNKNOWN` | WARN | A reference that does not resolve: the dossier's iteration folder, a search-log staging file, an A-nn of an experiment, an O-nn or `depends_on` story of a story proposal. |
| `DOSSIER_SECTION` | WARN | A `##` section of `templates/dossier.md` is missing (`Story proposals` may be left out in mode `quick`). |
| `WRITEBACK_REF` | ERROR, WARN | `writeback: done` without a `writeback_ref` (or with an empty or `unknown` one) is an ERROR; a `writeback_ref` with any other `writeback` is a WARN. |
| `RECOMMENDATION` | ERROR | `pending` not paired with confidence `unknown`, `pending` in a closed iteration or frozen copy, or `go` in mode `quick`. |
| `PO_REVIEW` | ERROR | An experiment or story proposal without `requires_po_review: true`. |
| `EXTERNAL_REF` | ERROR | A story proposal with `status: exported` without `external_ref`. |
| `EXP_OUTCOME` | ERROR, WARN | `outcome` supported, contradicted or inconclusive without `status: concluded`, or `not-run` on a concluded experiment (ERROR); a concluded experiment without `outcome` or `result` (WARN). |
| `EV_BLOCK` | ERROR | A `###` heading in the register that is not an evidence ID. |
| `EV_FIELD` | ERROR, WARN | A block field missing, empty or given twice (ERROR); an unknown block key (WARN). |
| `EV_ENUM` | ERROR | `source_type`, `evidence_class`, `confidence` or `status` outside its registry list. |
| `EV_DATE` | ERROR | `published` or `retrieved` not a date, or `retrieved` before `published`. |
| `EV_SOURCE` | WARN | `source_url` is not a URL, `repo:`, `tracker:` or `doc:` form. |
| `EV_DUPLICATE_OF` | ERROR | `duplicate_of` is not `none` or another existing block. |
| `EV_DUPLICATE_ORIGIN` | ERROR | Two blocks with `duplicate_of: none` share an `origin_key` after normalization (http(s) only: scheme and host lower-cased, default port, fragment, trailing slash and the parameters `utm_*`, `ref`, `fbclid`, `gclid` dropped; `repo:`, `tracker:`, `doc:` keys compared verbatim). |
| `FROZEN_LINK` | WARN | A relative Markdown link in a frozen `dossier-ITER-NN.md` that does not resolve from its iteration folder; [step 16](../references/research-sop.md#step-16-close) prefixes the living dossier's links with `../../` when freezing. |
| `ITER_AGENT` | ERROR | An `agents_*` item that is not an agent key; an agent in more than one of `agents_completed`, `agents_failed`, `agents_unavailable`; in a closed iteration, `agents_planned` not equal to the union of those three lists. |
| `ITER_GATE` | ERROR, WARN | A `gates_*` item that is not QG-01 to QG-12 (ERROR); a gate in two lists (WARN). |
| `ITER_WAIVER` | ERROR | A registry `non_waivable_gates` gate in `gates_waived`, or a `quick_waivable_gates` gate waived outside mode `quick`. |
| `ITER_STATUS` | ERROR, WARN | `completed` with any gate not passed or any failed, waived or unavailable item (ERROR); `completed-with-limitations` with nothing limiting it, or a closed iteration with `completed: none` (WARN). |
| `ITER_FROZEN` | ERROR | A closed iteration without its frozen `dossier-ITER-NN.md`. |
| `ITER_LOCK` | ERROR | An `in-progress` manifest without `run_id` or `heartbeat`. |
| `ITER_CONCURRENT` | ERROR | More than one iteration of the item is `in-progress` or `interrupted`; checked over all iterations, also with `--iteration`. |
| `STAGING_MISSING` | ERROR | An agent in `agents_completed` without a staging file (`review` exempt while `current_step` is below 10). |
| `STAGING_STATUS` | ERROR | A staging status that contradicts the manifest: not `complete` for a completed agent, not `failed` for a failed one, or `failed` for an agent missing from `agents_failed` of a closed iteration. |
| `SELF_MISSING` | ERROR | `--self-check`: a schema document is missing. |
| `SELF_SECTION` | ERROR | `--self-check`: a schema document lacks `## Fields`, `## Status lifecycle`, `## Validation` or `## Example`. |
| `SELF_FIELDS` | ERROR | `--self-check`: a `## Fields` or `## Evidence block fields` table disagrees with the registry. |
| `SELF_STATUS` | ERROR | `--self-check`: a status value not described under `## Status lifecycle`. |
| `SELF_EXAMPLE` | ERROR | `--self-check`: the `## Example` frontmatter is missing or invalid. |
| `SELF_TEMPLATE` | ERROR | `--self-check`: a template's frontmatter has an unknown or missing key, an unknown type, or a type used twice; or a type has no template. |
| `SELF_REGISTRY` | ERROR | `--self-check`: `non_waivable_gates` or `quick_waivable_gates` name a gate not in `gates`, or one gate is in both. |
| `SELF_CODES` | ERROR | `--self-check`: a validator code is missing from this table, or the table lists a code the validator does not emit. |

## Changing a field

Change `registry.json`, the type's `## Fields` table and its template's frontmatter together, then run:

```
python scripts/validate-dossier.py --self-check
```

It compares the registry with every `## Fields` table (field names, `Type`, `Required` yes or no), the evidence block table, the status values under `## Status lifecycle`, each `## Example`, the frontmatter keys of the templates, the gate lists of the registry and the `## Validation codes` table above, and exits 0 when they agree. Each disagreement is one `SELF_*` line: `SELF_MISSING`, `SELF_SECTION`, `SELF_FIELDS`, `SELF_STATUS`, `SELF_EXAMPLE`, `SELF_TEMPLATE`, `SELF_REGISTRY`, `SELF_CODES`.
