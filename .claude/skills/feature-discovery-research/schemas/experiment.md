# Schema: experiment

Frontmatter of `experiments/EXP-nn.md`, one proposed assumption test. Method: [`../references/discovery-methods.md`](../references/discovery-methods.md). Body: [`../templates/experiment.md`](../templates/experiment.md).

Location in the item folder: `experiments/`. Field types and the flat frontmatter subset: [`README.md`](README.md). Machine-readable source: [`registry.json`](registry.json).

ID rule: `id` matches `^EXP-\d{2,}$`.

## Fields

| Field | Type | Required | Meaning |
|---|---|---|---|
| id | string | yes | EXP-nn, equal to the file name. |
| type | string | yes | The literal type name of this file. |
| title | string | yes | Human-readable title. |
| status | status | yes | Lifecycle state, one value of the status list below. |
| assumptions | string-list | yes | A-nn IDs from the dossier's Assumptions that the experiment tests. |
| assumption_kind | enum:assumption_kind | yes | Kind of the assumptions tested; one kind per experiment, all listed assumptions share it (split an experiment that would test two kinds). |
| method | enum:experiment_method | yes | Experiment method, see references/discovery-methods.md. |
| success_criterion | string | yes | Measurable criterion fixed before the experiment runs. |
| iteration | string | yes | Iteration that last wrote the file, ITER-NN. |
| requires_po_review | bool | yes | Always true: an experiment is a proposal for the product owner. |
| result | string | no | One-line outcome against the success criterion, once concluded. |
| outcome | enum:experiment_outcome | no | Verdict on the tested assumptions: not-run until the experiment concludes (and when cancelled); supported, contradicted or inconclusive once concluded. |
| evidence | string-list | no | E-nnn IDs the experiment builds on or produced. |
| tags | string-list | no | Free keywords for search. |

## Status lifecycle

- `proposed`: written by the research lead in step 11, awaiting product-owner review.
- `approved`: the product owner approved running it.
- `running`: the experiment is being run.
- `concluded`: a result is recorded in `result`, the verdict in `outcome` (`supported`, `contradicted` or `inconclusive`), and the result as evidence in the register.
- `cancelled`: not run; the reason is in the body; `outcome` stays `not-run`.

## Validation

Checked by `python scripts/validate-dossier.py <item-folder>`; codes in brackets.

- Flat frontmatter subset, required keys, enums (`FM_PARSE`, `FM_MISSING`, `FM_TYPE`, `FM_ENUM`, `FM_VALUE`; an unknown key is a WARN `FM_UNKNOWN_KEY`); an unreadable file is `FILE_READ`; `id` matches `EXP-nn` and the file name (`ID_FORMAT`, `ID_MISMATCH`).
- `requires_po_review: true` (`PO_REVIEW`).
- `assumptions` are A-nn (`ID_FORMAT`) defined in the dossier (WARN `REF_UNKNOWN`); `evidence` items are E-nnn.
- One `assumption_kind` per experiment: all listed assumptions are of that kind (checked in review, not by the script).
- `outcome` `supported`, `contradicted` or `inconclusive` requires `status: concluded`, and a `concluded` experiment does not have `not-run` (`EXP_OUTCOME`); a `concluded` experiment without `outcome` or `result` is a WARN (`EXP_OUTCOME`).
- Every `E-nnn` resolves (`CITE_UNRESOLVED`); no provisional ID, also not inside HTML comments (`PROVISIONAL_LEAK`).
- A code fence or HTML comment open at the end of the file is an error (`FENCE_UNCLOSED`); a fence closes only with a line of the same character, at least as many.

## Example

```yaml
---
id: EXP-01
type: experiment
title: Do field teams lose work when connectivity drops?
status: proposed
assumptions:
  - A-01
assumption_kind: desirability
method: interview
success_criterion: At least 5 of 8 interviewed field leads report lost or re-entered board updates in the last month
iteration: ITER-01
requires_po_review: true
evidence:
  - E-003
tags: []
---
```
