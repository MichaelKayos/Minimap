# Schema: Run snapshot (type `snapshot`)

The immutable, machine-readable state of all living inventories at the end of a run (SOP step 26), written by `python scripts/generate-delta.py snapshot <kb> --run <RUN>`. `generate-delta.py diff` compares two snapshots to draft the mechanical delta classes without Git ([knowledge-management.md §11](../references/knowledge-management.md#11-snapshots-and-immutability)). Never edited by hand.

- **ID format:** `SNAP-RUN-YYYYMMDD-NN` (regex `^SNAP-RUN-\d{8}-\d{2}$`). Example: `SNAP-RUN-20261211-01`.
- **Folder:** `runs/<RUN>/` in the knowledge base; the filename is the ID plus `.md`.
- **Frontmatter `type`:** `snapshot`.
- **Template:** none; the script writes the note. Stored as `runs/<RUN>/SNAP-<RUN>.md`.

## Fields

Rows mirror [`registry.json`](registry.json) exactly; field types are defined in [README.md](README.md#field-types).

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | `SNAP-` plus the run ID. |
| type | string | yes | Always `snapshot`. |
| title | string | yes | e.g. `Snapshot RUN-20261211-01`. |
| status | status | yes | Always `final`. |
| run | link | yes | Run the snapshot belongs to. |
| created | date | yes | Date written. |

## Status lifecycle

Allowed values of `status`, in registry order. **Human-only** marks statuses set only from a recorded human decision ([knowledge-management.md §6](../references/knowledge-management.md#6-lifecycle-statuses)).

| Status | Meaning | Allowed transitions to |
|---|---|---|
| `final` | Written once at run end; immutable. | none |

## Enums

None.

## Relationships

- `run` → the run manifest.
- Each `## Entities` row links one living entity, so the backlinks pane of an entity lists every snapshot that recorded it.

## Body

Starts with `# <ID> <title>`, then one table under `## Entities`, one row per living entity note (all statuses), sorted by ID:

`| ID | Type | Title | Status | Delta | Confidence | Priority | Attractiveness | Severity | Evidence | Last reviewed | Hash |`

| Column | Content |
|---|---|
| ID | Wikilink, e.g. `[[GAP-0001]]`. |
| Type, Title, Status, Delta, Confidence | Frontmatter values. |
| Priority | `priority_class` or `-`. |
| Attractiveness | `attractiveness` or `-`. |
| Severity | `severity` or `-`. |
| Evidence | Number of `evidence` links. |
| Last reviewed | `last_reviewed`. |
| Hash | First 12 hex characters of the sha256 of the note's content without its volatile parts: the parsed frontmatter without `last_run`, `delta`, `last_reviewed`, as key-sorted pairs (key order and quoting style do not count), plus the body without the `## History` section (headings inside code fences do not end or start it), whitespace-normalized. Definition: `note_hash` in [`../scripts/cpi_common.py`](../scripts/cpi_common.py). |

Then one table under `## Files`: `| Path | sha256-12 |`, one row per file under `runs/<RUN>/` (KB-relative path) except the snapshot itself, the run manifest and dotfiles (`.DS_Store`, editor state) (steps 26 and 27 finalize the manifest after the snapshot), plus the run's baseline note; the hash is the first 12 hex characters of the sha256 of the file with a UTF-8 BOM removed and line endings normalized to LF. `validate-research.py` compares the files of every earlier completed run with this table (`RUN_IMMUTABLE`; a snapshot without the table is reported as `RUN_IMMUTABLE_UNCHECKED`).

## Validation

Script checks (see [`../scripts/`](../scripts/)):

- `validate-frontmatter.py`: the frontmatter parses as the flat subset; every required field is present (`[]` is a valid list value); `status` and enum fields hold allowed values; `id` equals the filename stem; dates are ISO; links are quoted wikilinks.
- `validate-references.py`: every wikilink resolves; the ID is unique across the KB.
- `validate-research.py --run`: a completed run has its snapshot; files of earlier completed runs equal their snapshot's `## Files` table (`RUN_IMMUTABLE`).
- `generate-delta.py snapshot` and `diff` refuse to run while a note in an entity folder has frontmatter errors, is not UTF-8, or has a type other than its folder's (`DELTA_PARSE`, exit 1).

Semantic rules (checked by the lead in step 24; candidates for script checks):

- No field outside the Fields table; `type` equals the type name; `id` matches the ID format; `score` fields hold 0, 1, 2, 3 or `unknown`; `link-or-none`, `date-or-none` and `date-or-unknown` hold their literal only where the type allows it.
- Written only by `generate-delta.py snapshot`; never edited after the run is completed (QG-19).
- The `## Entities` table lists every living entity note of the KB at run end.
- IDs listed in any snapshot stay reserved: the next free number counts them ([knowledge-management.md §3](../references/knowledge-management.md#3-identifiers)).

## Example

A complete valid frontmatter block for the fictional product Tallyboard.

```yaml
---
id: SNAP-RUN-20261211-01
type: snapshot
title: Snapshot RUN-20261211-01
status: final
run: "[[RUN-20261211-01]]"
created: 2026-12-11
---
```
