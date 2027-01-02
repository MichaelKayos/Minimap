---
name: slice-tickets
description: Cuts an accepted plan into vertical, independently verifiable tickets with acceptance criteria, check plan, blockers and requirement references in the format of the local tracker. Use after requirements and design are accepted, when a ticket is too big, or when requirements have no ticket ("Tickets schneiden", "Backlog verfeinern", "Aufgaben ableiten", "User Stories anlegen").
---

# Cut a plan into tickets

A ticket is a slice someone can see, check and return. `ready-for-orchestrator` judges afterwards whether it can be built unattended.

## Contract

| | |
|---|---|
| Trigger | G3 to G5 met or skipped with a reason; or a requirement without a ticket |
| Preconditions | Requirements with IDs, decisions numbered |
| Required input | Path of the plan |
| Optional input | Existing tickets of the area, story map |
| Tools | File reading and writing, `npm run wertstrom:spur` |
| Allowed | Create and edit tickets under `.scratch/<area>/issues/`. Not: tickets someone claims, code, new decisions |
| Output | Tickets in build order with blockers |
| Artifacts | `issues/NN-<slug>.md` in the format of `docs/agents/issue-tracker.md` |
| Quality | Vertical, one session long, testable; each criterion has a `Prüfung:` line; no requirement is copied, only referenced |
| Stop | A slice needs a decision the plan lacks: ask, or give the ticket `needs-info` |
| On failure | Numbers collide with another branch: take the next free one and correct the references |
| Verification | `npm run wertstrom:spur -- <plan>` reports no must-requirement without a ticket |
| Next | `trace-value`, then `ready-for-orchestrator` |

## 1. Slice

Each ticket runs through all layers it needs and shows a result. Preparing work is its own ticket only when two others need it. Split by use-case path, rule or data, not by layer. The first ticket is the riskiest useful one.

Done when: every ticket could be accepted without the later ones.

## 2. Write

Follow `docs/agents/issue-tracker.md` exactly. In addition, two lines below the tracker lines:

```markdown
Plan: [<Titel>](../specs/<plan>.md) · Entscheidungen 1, 3

**Anforderungen:** A1, A3
```

Criteria describe observable behaviour, one per line, each followed by `  - Prüfung: <standard|review|critical> · <Erwartung> · <Referenz>`. Use `critical` for lost data, rights, migrations and publishing.

A ticket that replaces an existing way gets one criterion for what the old way could do: the new way can do it too, or the plan names the decision to drop it.

Done when: each ticket has What to build, Type, Status `needs-triage`, criteria with checks, and its requirements.

## 3. Order

`**Blocked by:**` only for real dependencies; the numbers follow the build order. Name the files two tickets share, because those cannot be built side by side.

Done when: the blockers have no cycle and at least one ticket is free.

## 4. Check coverage

Run `npm run wertstrom:spur -- <plan>` and close the gaps it lists, or record a reason in the plan.

Done when: the script shows no uncovered must-requirement, and the user has seen the list of tickets.
