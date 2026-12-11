# Templates

File layouts of a research item. Each template owns the body sections of its file; the frontmatter fields are defined in [`../schemas/`](../schemas/README.md) and [`../schemas/registry.json`](../schemas/registry.json), the folder layout and IDs in [`../references/research-record.md`](../references/research-record.md). Copy a template, replace every `<placeholder>`, keep the section headings and their order, and delete the instruction comments.

Paths are relative to the item folder `<research_dir>/<item-slug>/`; `ITER-NN` is the current iteration.

| Template | File in the item folder | Written in SOP step | By |
|---|---|---|---|
| [`intake.md`](intake.md) | `iterations/ITER-NN/intake.md` | 2 (Intake), once | research lead |
| [`iteration.md`](iteration.md) | `iterations/ITER-NN/ITER-NN.md` | 2 (created), updated after every step, final status in 16 | research lead |
| [`dossier.md`](dossier.md) | `dossier.md`; frozen copy `iterations/ITER-NN/dossier-ITER-NN.md` | 4 to 13 (sections filled as their steps complete), 14 (Write-back section), 16 (frozen) | research lead |
| [`staging.md`](staging.md) | `iterations/ITER-NN/staging/<agent_key>.md` | 7 (each perspective), 10 (review perspective, with Verdicts) | the perspective itself |
| [`evidence-register.md`](evidence-register.md) | `evidence-register.md` | 3 (new inputs of a follow-up: experiment results, user material), 4 (product context evidence), 8 (merge), 10 (follow-up evidence) | research lead |
| [`opportunity-tree.md`](opportunity-tree.md) | `opportunity-tree.md` | 11 | research lead |
| [`experiment.md`](experiment.md) | `experiments/EXP-NN.md` | 11 | research lead |
| [`story-proposal.md`](story-proposal.md) | `stories/STORY-NN.md` | 12 | research lead |
| [`writeback-summary.md`](writeback-summary.md) | no file: the block appended to the epic (or comment, or linked file) | 14, only as authorized ([`../references/writeback-policy.md`](../references/writeback-policy.md)) | research lead |

`writeback-summary.md` has no frontmatter. Its start and end marker comments delimit the block in the epic and carry the iteration ID; where and how the block is placed is ruled by [`../references/writeback-policy.md`](../references/writeback-policy.md).

Check a filled item folder with `python scripts/validate-dossier.py <item-folder>`; check that the templates still match the registry with `python scripts/validate-dossier.py --self-check`.
