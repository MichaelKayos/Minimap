---
name: trace-value
description: Checks the trace from requirement through tickets, criteria, evidence and commits to release and outcome for one plan and reports every break in the chain. Use before the readiness gate, before a release, after a change of requirements, or when asked whether everything was built and proven ("Rückverfolgbarkeit", "Abdeckung prüfen", "Gap-Analyse", "was fehlt noch").
---

# Trace value through the chain

The chain is read from the files that exist anyway. There is no trace matrix to maintain. If you built or orchestrated this work, or its author's reasoning is in your context, start a fresh read-only subagent with the path and this skill and pass its result on unchanged.

## Contract

| | |
|---|---|
| Trigger | Gate G6, G8 or G10, a changed requirement, doubt about completeness |
| Preconditions | A plan with `## Anforderungen` |
| Required input | Path of the plan |
| Optional input | The gate it is for |
| Tools | `npm run wertstrom:spur`, Git, file reading |
| Allowed | Read and run the script. Not: tick criteria, write evidence, close tickets |
| Output | Coverage per requirement, gaps, and gaps the script cannot see |
| Artifacts | None; `--json` for further use |
| Quality | Coverage counts evidence, not ticks |
| Stop | The plan has no requirement IDs: send it to `define-requirements` |
| On failure | The script rejects the file: report the line, do not guess |
| Verification | Open the evidence of at least two requirements and compare it with the criterion |
| Next | `slice-tickets` for a missing ticket, the build for missing evidence, otherwise the gate |

## 1. Run

```bash
npm run wertstrom:spur -- .scratch/<area>/specs/<plan>.md            # table and gaps
npm run wertstrom:spur -- .scratch/<area>/specs/<plan>.md --streng   # exit code 1 on a gap
npm run wertstrom:spur -- .scratch/<area>/specs/<plan>.md --belegt   # for G8: also on a criterion without evidence
```

Exit code 1 also comes without a flag and without a gap when a board file cannot be read, in any area: stderr names it, and the report is incomplete until it is readable.

Done when: you have the table and the list of gaps, and stderr is empty.

## 2. Look where the script cannot

- Does a requirement serve the problem and the goal, or did it slip in?
- Does the ticket's criterion test the requirement, or something easier?
- Is there built behaviour that no requirement asks for?
- Did a decision or requirement change after its evidence was written?

Done when: each question has an answer with a place.

## 3. Report

Gaps that block the gate first, each with the skill that closes it. State the numbers as they are (requirements with ticket, criteria with evidence); a high share is not the goal.

Done when: every gap has an owner skill or a recorded reason.
