# Write-back policy

The one place where this skill writes outside the research folder: a short summary block appended to the researched epic, in step 14 only, and only as authorized here. Everything else in the tracker, the epic and the product repository stays read-only. Field definitions: `writeback` and `writeback_ref` in [`../schemas/dossier.md`](../schemas/dossier.md). Reading the epic: [`tracker-adapters.md`](tracker-adapters.md).

## 1. Authorization

Three inputs decide, in this order of precedence:

1. **The user's instruction in this run.** It may always reduce writing ("research only", "don't touch the ticket", "just show me the summary"). It increases writing only when the user explicitly asks for a write-back in this run ("append the summary to TB-142").
2. **Config `writeback.mode`:**
   - `off` (default): never write.
   - `ask`: prepare the block, show it with its target, write only after the user confirms in this run.
   - `append-summary`: write the block without asking, within the unattended rule below.
3. **Unattended rule (hard guardrail).** In a run without a user present to answer (scheduled, autopilot, CI, background agent; manifest `attended: false`, set in [`research-sop.md` step 1](research-sop.md#step-1-load-configuration)), the lead writes only when `writeback.mode: append-summary` **and** the target is a local Markdown file in a branch or worktree of the product repository. An unattended run never writes to an external tracker (GitHub, GitLab, Jira, Azure DevOps, Linear, other), whatever the config says.

Absence of an answer is never consent. When `ask` needs an answer the run cannot get, the block stays prepared and the state is `pending-authorization`.

## 2. Outcome table

Every run ends in exactly one registry value of `writeback` (enum in [`../schemas/registry.json`](../schemas/registry.json)). Record it in the dossier frontmatter and explain it in the dossier's `## Write-back` section.

| Situation | `writeback` | `writeback_ref` |
|---|---|---|
| The user said not to write in this run (any mode) | `off` | absent |
| `writeback.mode: off` and the user did not ask for a write-back in this run | `off` | absent |
| `writeback.mode: off`, user present and explicitly asked for the write-back in this run, write succeeded | `done` | required |
| `ask`, user present, user confirmed, write succeeded | `done` | required |
| `ask`, user present, user declined | `declined` | absent |
| `ask`, no user present (unattended) | `pending-authorization` | absent |
| `append-summary`, attended run, write succeeded | `done` | required |
| `append-summary`, unattended, target is a local Markdown file in a branch/worktree, write succeeded | `done` | required |
| `append-summary`, unattended, target is an external tracker | `pending-authorization` | absent |
| Authorized, but no write channel exists (read-only connector, pasted item with `tracker: other`, no permission) | `proposed` | absent |
| Authorized, write attempted and failed (error from the CLI or connector, target changed beyond splicing, marker lines damaged, §3) | `failed` | absent; the error goes into `## Write-back` |
| The user asked for the text only, to apply it themselves | `proposed` | absent |

`done` always comes with `writeback_ref`, and only `done` has one; it is the concrete reference of what was written (file path with iteration, comment URL with its id, issue URL), never `unknown` or empty. The validator rejects `done` without it and warns on a `writeback_ref` with any other value. `failed` is retried only by a later run or by the user; the next iteration's step 14 decides afresh. For every value other than `off`, the prepared block is kept verbatim in the dossier's `## Write-back` section so the user can apply it later.

## 3. What may be written

Only the block rendered from [`../templates/writeback-summary.md`](../templates/writeback-summary.md), which owns its content (three to five key findings, the riskiest assumptions with their experiments). Nothing outside it: no full dossier, no story texts, no status, label, assignee, estimate or field changes.

The template carries the marker lines; the lead fills in the iteration ID in the start line and keeps both lines exactly:

```markdown
<!-- feature-discovery-research:start ITER-02 -->
...rendered block...
<!-- feature-discovery-research:end -->
```

**Marker form per tracker.** HTML comments survive only where the target stores Markdown as written. Where a tracker converts the text to rich text, treat comments as not preserved:

| Target | Marker form | How the block is found again |
|---|---|---|
| Markdown file | HTML comment lines as above | by the marker lines |
| GitHub, GitLab (issue body or comment) | HTML comment lines as above (kept in the stored Markdown) | a comment: by its stored id first (§4), then by the marker lines in own comments; the body: by the marker lines |
| Jira, Azure DevOps, Linear | visible marker lines: `[feature-discovery-research:start ITER-02]` and `[feature-discovery-research:end]`, each on its own line | a comment: by its stored id only (§4); the body: by the visible marker lines, after a read-back confirmed they survived the first write |

After every write to Jira, Azure DevOps or Linear, read the target back and check that both marker lines are present. If they are not, the write happened but cannot be found again by markers. Record `done` with the reference (the comment's id, or the item URL for the body), because the target now holds the block. For the body, add to `## Write-back` "marker lines not preserved: later runs do not write to the body until the user removes this block or switches `writeback.target` to `comment`", tell the user, and in later runs treat that note as `proposed` for the body target.

**Idempotence.** The target holds at most one block of this skill. Before writing, search the target for a start marker line (`<!-- feature-discovery-research:start ITER-` or `[feature-discovery-research:start ITER-`) and the next end marker line:

- Found (from this or an earlier iteration): replace everything from the start line through the end line with the new block. The epic then shows the latest iteration only; earlier summaries remain in the frozen dossiers.
- Not found: append the block at the end, separated by one blank line.
- A start line without an end line, or more than one start line: do not write; record `failed` with the reason "marker lines damaged" and show the user the block and the lines found.

Every byte outside the marker lines stays exactly as it was. Splice on the freshly read text, never on the intake snapshot: re-read the target immediately before writing and, if its version marker changed since intake, splice into the new text and note the change in `## Write-back`.

## 4. Targets and recipes

`writeback.target` chooses where the block goes:

| Target | Markdown file | GitHub / GitLab | Jira / Azure DevOps / Linear |
|---|---|---|---|
| `epic-body` | Splice into the item file. | Edit the issue description. | Edit the description through the connector. |
| `comment` | Not available; fall back to `epic-body` and say so. | One comment, edited on re-run. | One comment, edited on re-run. |
| `linked-file` | Write the block to `<item-file-stem>.research.md` beside the item file. | Not available; use `comment`. | Not available; use `comment`. |

Recipes (all with the identity the user already authenticated; credentials are never written anywhere). A comment is only ever edited when it was written by that identity and holds the start marker; comments of other people are never edited, even when they quote the block.

- **Markdown file:** read the file, splice per §3, write it back. Do not commit; the user commits. `writeback_ref: "<repo-relative path>#ITER-NN"` (double-quoted in frontmatter because of `#`, see [`research-record.md` §3](research-record.md#3-frontmatter-rules)).
- **GitHub, `epic-body`:** `gh issue view <n> --repo <owner/repo> --json body,updatedAt`, splice, write the new body to a temporary file outside the research folder, `gh issue edit <n> --repo <owner/repo> --body-file <tmp>`. `writeback_ref`: the issue URL.
- **GitHub, `comment`:**
  1. Own login: `gh api user -q .login`.
  2. Stored id first: when the previous `writeback_ref` of the dossier is a comment URL (`...#issuecomment-<id>`), read it with `gh api repos/<owner/repo>/issues/comments/<id> --jq '{login: .user.login, body: .body}'`. It exists, `login` is the own login and the body holds the start marker: that is the comment.
  3. Otherwise search every page of comments, own ones only: `gh api --paginate repos/<owner/repo>/issues/<n>/comments --jq '.[] | select(.user.login == "<login>") | select(.body | contains("<!-- feature-discovery-research:start")) | .id'`. One id: that is the comment. More than one: `failed`, "marker lines damaged" (§3). None: create a new comment.
  4. Edit: write the comment body with the spliced block to a temporary file outside the research folder, `gh api -X PATCH repos/<owner/repo>/issues/comments/<id> -F body=@<tmp>`. Create: `gh issue comment <n> --repo <owner/repo> --body-file <tmp>`, and take the new comment's URL from its output.
  5. `writeback_ref`: the comment's URL with its id (`html_url`, `...#issuecomment-<id>`), so the next run finds it in step 2 without searching.
- **GitLab:** the same pattern with `glab api` for notes (`projects/<url-encoded group/project>/issues/<iid>/notes`, all pages, own `author.username` only; edit by stored note id) and `glab issue note` to create; check `glab --help` for the installed version. `writeback_ref`: the note URL with its id.
- **Jira, Azure DevOps, Linear:** only through the connector's comment or description update operation, when the connector offers one; otherwise `proposed`. Use the visible marker form (§3). A comment is edited only by its stored id: `writeback_ref` holds the comment URL or `<item_ref>#comment-<id>` as the connector returns it; on a re-run, read that comment by id, check that it is the own identity's and holds the start marker, then update it. Without a stored id, or when the stored comment is gone, create a new comment and say in `## Write-back` that an older block may remain for the user to delete. Read back after every write (§3).

## 5. Story proposals in the tracker

The skill creates stories or issues in a tracker only when **both** hold: config `writeback.allow_create_stories_in_tracker: true`, **and** the user confirms in this run, after seeing the list of stories to create. An unattended run never creates them. Each created item gets the story's title and body text plus a link back to the story proposal file; afterwards the proposal gets `status: exported` and `external_ref: <url or key>`. A failed creation leaves the proposal at `status: proposal` and is listed in `## Write-back`. Created items are not edited on re-runs; a later iteration lists differences for the product owner instead.

## 6. Recording

- Dossier frontmatter: `writeback` (one value per §2) and, for `done`, `writeback_ref`.
- Dossier `## Write-back`: mode and target from config, the user's instruction in this run (quoted), attended or unattended, the outcome and reason, the prepared block when not `done`, the error text of a `failed` write, and story items created.
- QG-11 checks this record, see [`quality-gates.md`](quality-gates.md).

A write-back problem never blocks the research: steps 15 and 16 run regardless, and the final summary states the write-back state.

## 7. Completing a prepared write-back later

When the dossier holds a prepared block (`writeback` is `pending-authorization`, `proposed`, `declined` or `failed`) and the user later asks for it to be written ("write the summary for TB-142 now"), run a **write-back-only run**, not a new iteration:

1. The run must be attended and the request explicit; §1 applies as in step 14, with this request as the user's instruction.
2. Check that the living `dossier.md` still belongs to the latest completed iteration (its `iteration` equals the highest completed `ITER-NN`) and that no iteration is `in-progress` or `interrupted`. Otherwise stop: the next iteration's step 14 decides.
3. Take the block verbatim from the living dossier's `## Write-back`; do not re-render it or change its iteration ID or date.
4. Re-read the target and write per §3 and §4.
5. Update the living `dossier.md`: `writeback`, `writeback_ref` for `done`, and `## Write-back` (the new instruction quoted, the date, the outcome). Append a line to the step log of that iteration's manifest: "write-back completed on <date>: <outcome>, <reference>". The frozen `dossier-ITER-NN.md` keeps the state it was frozen with.
6. Run `python scripts/validate-dossier.py <item-folder>` and report the outcome to the user.
