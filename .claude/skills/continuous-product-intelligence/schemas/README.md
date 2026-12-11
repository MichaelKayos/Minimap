# Schemas

Field definitions for every note type of the knowledge base. [`registry.json`](registry.json) is the machine-readable source of truth (field names, types, required/optional, enums, statuses, ID formats, folders, body tables) and of the run rules the validators apply (status classes per type: terminal, closed, evidence-exempt, human-only; release status to product state; required reports per mode and depth; gate IDs and names; the perspective table per mode); each document below explains one type and mirrors the registry exactly in its `## Fields` table. The data contract around them (KB layout, IDs, ownership, staging, manifests, snapshots) is [`../references/knowledge-management.md`](../references/knowledge-management.md).

## Index

| Document | Type | ID format | Folder | Living entity |
|---|---|---|---|---|
| [competitor.md](competitor.md) | `competitor` | `CMP-NNNN` | `competitors/` | yes |
| [capability.md](capability.md) | `capability` | `CAP-NNNN` | `capabilities/` | yes |
| [user-problem.md](user-problem.md) | `user-problem` | `UP-NNNN` | `user-problems/` | yes |
| [feature-request.md](feature-request.md) | `feature-request` | `FR-NNNN` | `feature-requests/` | yes |
| [product-gap.md](product-gap.md) | `gap` | `GAP-NNNN` | `gaps/` | yes |
| [opportunity.md](opportunity.md) | `opportunity` | `OPP-NNNN` | `opportunities/` | yes |
| [market-signal.md](market-signal.md) | `market-signal` | `MS-NNNN` | `market-signals/` | yes |
| [evidence.md](evidence.md) | `evidence` | `EV-NNNN` | `evidence/` | yes |
| [segment.md](segment.md) | `segment` | `SEG-NNNN` | `segments/` | yes |
| [recommendation.md](recommendation.md) | `recommendation` | `REC-NNNN` | `recommendations/` | yes |
| [backlog-candidate.md](backlog-candidate.md) | `backlog-candidate` | `BLC-NNNN` | `backlog-candidates/` | yes |
| [product-decision.md](product-decision.md) | `decision` | `DEC-NNNN` | `decisions/` | yes |
| [product-baseline.md](product-baseline.md) | `product-baseline` | `PB-YYYYMMDD-NN` | `baselines/` | no |
| [research-run.md](research-run.md) | `research-run` | `RUN-YYYYMMDD-NN` | `runs/<RUN>/` | no |
| [snapshot.md](snapshot.md) | `snapshot` | `SNAP-RUN-YYYYMMDD-NN` | `runs/<RUN>/` | no |
| [report.md](report.md) | `report` | `RUN-YYYYMMDD-NN-<report_kind>` | `runs/<RUN>/reports/` | no |
| [staging.md](staging.md) | `staging` | `STG-RUN-YYYYMMDD-NN-<agent_key>` | `runs/<RUN>/staging/` | no |

Living entities carry the common entity fields (`id`, `type`, `title`, `status`, `first_observed`, `last_reviewed`, `last_run`, `delta`, `confidence`, optional `aliases`, `tags`, `superseded_by`) and end with a `## History` section. Run-bound notes (baseline, run manifest, snapshot, report, staging) carry only their own fields and are immutable once their run is completed.

## Field types

The `Type` column of every `## Fields` table uses these names (registry `field_types`):

| Type | Allowed values |
|---|---|
| `string` | Non-empty scalar text. Use the literal unknown when the value is not known. |
| `int` | Non-negative integer. |
| `date` | ISO date YYYY-MM-DD. |
| `date-or-unknown` | ISO date or the literal unknown. |
| `date-or-none` | ISO date or the literal none. |
| `link` | Quoted wikilink to a stable ID, e.g. "[[EV-0001]]". |
| `link-or-none` | Quoted wikilink or the literal none. |
| `link-list` | Block list of quoted wikilinks; [] when empty. |
| `string-list` | Block list of scalars; [] when empty. |
| `score` | 0, 1, 2, 3 or unknown (anchors in references/prioritization-framework.md). |
| `bool` | true or false. |
| `enum:<name>` | One value of enums.<name>. |
| `status` | One value of the type's own `status` list in the registry, listed under Status lifecycle in its schema document. |

Required means the key is present with a valid value; `unknown`, `none` and `[]` count as present where the type allows them. Optional keys may be omitted; when present they follow their type.

## Frontmatter format

All frontmatter is written in the flat YAML subset of [knowledge-management.md §4](../references/knowledge-management.md#4-frontmatter-rules): one `key: value` per line, scalars or block lists, quoted wikilinks (`"[[EV-0012]]"`), `[]` for an empty list, no nested maps, no multi-line strings, no comments. The examples in each schema document follow it.

## Validation

Codes the scripts report for every note type; type-specific codes are in the `## Validation` section of each schema document, gate mapping in [`../references/quality-gates.md`](../references/quality-gates.md). Levels: `ERROR` unless marked warning.

- **Parsing (all notes):** `FM_MISSING` (no frontmatter block), `FM_UNTERMINATED` (block not closed), `FM_SYNTAX` (not `key: value`, or a list item without key), `FM_KEY_FORMAT` (key not snake_case ASCII), `FM_DUPLICATE_KEY`, `FM_INDENT` (mixed list indentation), `FM_TAB`, `FM_COMMENT`, `FM_CHAR` (NUL, U+0085, U+2028 or U+2029, also when produced by an escape), `FM_ENCODING` (file not UTF-8), `FM_QUOTE` (unterminated quote, or a backslash escape YAML double quotes do not define), `FM_NEEDS_QUOTES` (a plain value starting with a special character, `- ` or `? `, or containing `: ` or ` #`), `FM_UNQUOTED_WIKILINK`, `FM_INLINE_LIST` (an inline list other than `[]`), `FM_NESTED_MAP`, `FM_MULTILINE` (`|`, `>`), `FM_NULL` (`~` or `null`; write `unknown`, `none` or `[]`), `FM_ANCHOR`, `FM_EMPTY_VALUE` (empty value or list item; write `unknown`, `none` or `[]`).
- **Fields:** `FM_MISSING_FIELD`, `FM_UNKNOWN_TYPE`, `FM_UNKNOWN_FIELD` (warning: a key the type does not define), `FM_TYPE` (value does not fit the field type), `FM_DATE`, `FM_LINK` (not a single wikilink), `FM_STATUS`, `FM_ENUM`, `FM_REGISTRY` (the registry names an unknown field type: a package defect).
- **IDs:** `FM_ID_FILENAME` (`id` differs from the filename), `FM_ID_FORMAT` (`id` does not match the type's ID format), `FM_ID_MISMATCH` (a run-bound ID does not match its run or report kind).
- **Body tables:** `TABLE_MISSING` (warning: section or table absent), `TABLE_COLUMNS`, `TABLE_ROW` (wrong cell count), `TABLE_ENUM`, `TABLE_LINK`.
- **References (`validate-references.py`):** `REF_UNRESOLVED`, `REF_DUPLICATE_ID`, `REF_WRONG_FOLDER`, `REF_PROVISIONAL_ID`, `REF_TARGET_MISSING` (`superseded_by` or `duplicate_of` target missing), `REF_SELF` (it points at the note itself), `REF_SUPERSEDED_STATUS` (warning: `superseded_by` on a non-terminal status), `REF_UNDISCOVERED` (warning: a note with a registry `type` outside the registry folders).
- **Package self-check (`validate-research.py --self-check`, never on a KB):** `SELF_REGISTRY` (registry inconsistent), `SELF_NO_SCHEMA_DOC`, `SELF_SCHEMA_MISSING`, `SELF_SCHEMA_UNMAPPED` (warning), `SELF_UNKNOWN_TYPE`, `SELF_FIELDS_TABLE`, `SELF_FIELDS_ROW`, `SELF_FIELD_MISSING`, `SELF_FIELD_EXTRA`, `SELF_FIELD_DUPLICATE`, `SELF_REQUIRED_VALUE`, `SELF_REQUIRED_MISMATCH`, `SELF_TYPE_MISMATCH` (a `## Fields` table differs from the registry), `SELF_ENUM_MISSING`, `SELF_ENUM_UNKNOWN`, `SELF_ENUM_MISMATCH` (`## Enums` differs), `SELF_HUMAN_ONLY` (the Human-only marks of a status table differ from `status_classes`), `SELF_TEMPLATE_MISSING`, `SELF_TEMPLATE_TYPE`, `SELF_TEMPLATE_REPORT_KIND`, `SELF_TEMPLATE_KEY_MISSING`, `SELF_TEMPLATE_KEY_UNKNOWN` (a template's frontmatter differs from its type), `SELF_PERSPECTIVES` (the SKILL.md perspective table differs from registry `perspectives`), `SELF_GATES` (the gate headings of `quality-gates.md` differ from registry `gates`).

## Changing a field

1. Change [`registry.json`](registry.json).
2. Change the `## Fields` table (and enums, statuses, example) of the schema document.
3. Change the template under [`../templates/`](../templates/) that serves the type.
4. Run `python scripts/validate-research.py --self-check`; done when it exits 0.
