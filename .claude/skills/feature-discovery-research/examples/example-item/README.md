# Worked example: TB-142 "Offline mode for boards"

**Everything in this folder is fictional.** Tallyboard is an invented team task-board app; its repository, backlog, community forum, feedback board, support desk, customers, interview participants, competitors ("Example Boards", "Sample Kanban"), quotes, counts, dates and commit hashes are made up to show the skill's files. Every URL points to `example.com`; every `repo:<path>@<sha>` points to a repository that does not exist. Do not cite any of it as evidence.

[`tb-142-offline-mode-for-boards/`](tb-142-offline-mode-for-boards/) is one complete item folder as the skill leaves it after two iterations:

| Iteration | Mode | Status | Recommendation | Write-back |
|---|---|---|---|---|
| [ITER-01](tb-142-offline-mode-for-boards/iterations/ITER-01/ITER-01.md) | `standard` | `completed-with-limitations` (the triggered `value` perspective failed twice; the triggered `market` perspective completed) | `reshape`, confidence medium, decision table row 3: start with read-only offline boards on mobile | `proposed` (the user asked for the text only) |
| [ITER-02](tb-142-offline-mode-for-boards/iterations/ITER-02/ITER-02.md) | `follow-up` | `completed` | `go` for the reshaped first slice, confidence medium, decision table row 2, after EXP-01 (desirability) and EXP-03 (usability) met their criteria; capped at medium because the participants were recruited by the product owner and EXP-03 used a prototype | `done`, spliced into the epic file |

The example assumes Tallyboard's copy of [`../../config/feature-research.config.example.yaml`](../../config/feature-research.config.example.yaml) with these changes: `tracker.kind: markdown-file` with `tracker.location: backlog/epics/*.md` and `tracker.read_via: file` (the epic is the file `backlog/epics/tb-142-offline-mode.md`), `writeback.target: epic-body`, and a third audience `field-service teams who update shared boards on site` added to `product.audiences`. `writeback.mode: ask`, the vision document `docs/vision.md` and the competitor seeds are as shipped.

Read [`../example-walkthrough.md`](../example-walkthrough.md) for a narrated run of ITER-02 through the sixteen steps. Check the folder with:

```
python scripts/validate-dossier.py examples/example-item/tb-142-offline-mode-for-boards
python scripts/validate-dossier.py examples/example-item/tb-142-offline-mode-for-boards --iteration ITER-01
python scripts/validate-dossier.py examples/example-item/tb-142-offline-mode-for-boards --iteration ITER-02
```
