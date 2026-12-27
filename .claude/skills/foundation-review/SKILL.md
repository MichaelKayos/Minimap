---
name: foundation-review
description: Reviews the whole Minimap codebase with parallel read-only reviewers and web research, and writes a dated review under docs/review/ plus a wave plan of work packages under .scratch/architecture/specs/ for an orchestrator, ending with the prompt that starts the build in a fresh session. Use when asked to review the foundation, architecture or code quality of the whole codebase and plan its improvement ("Fundament-Review", "Review der Codebasis", "Verbesserungsplan"), or after a large plan has been built. A diff, branch or ticket goes to code-review.
---

# Foundation review

The run produces two files and changes no source: a **review** (what is true of the codebase today, with evidence) and a **plan** (work packages in waves that an orchestrator builds in a fresh session). It ends with the **kick-off prompt** that starts that session. You coordinate and write; subagents do the reading. The question behind every finding is the owner's goal: a solid foundation that is easy to modify and extend.

Three words carry the method. A previous finding is fixed **in depth** or only **to the letter** (the file exists, callers go around it). A finding is **verified** (its reporter read the code path end to end) or **inferred** (it follows from reading and was not reproduced), and says which. **Ceremony** is every file a change must touch only to map one list to another; counting it gives the **Messlatte**, the yardstick the plan is measured by.

Reference run: `docs/review/foundation-review-2.md` and `.scratch/architecture/specs/politur.md` (9 December 2026; nine subagents, about 1.9 million subagent tokens).

## 1. Frame

Read the applicable `AGENTS.md` and `CLAUDE.md`, `docs/architecture.md`, [the design review guide](../../../docs/howto/architektur-pruefen.md), `DEFINITION_OF_DONE.md`, `docs/agents/issue-tracker.md`, the latest `docs/review/foundation-review-*.md` and the plan it names, including that plan's "Stand nach Welle N" sections. The review range is the latest review's commit to `HEAD`; the new review is number `<n>`.

If the last plan still has waves without a "Stand" section, tell the user and recommend finishing it first. Reviewing now is possible: its unbuilt packages are then carried under "Vorhandene Tickets" and are not found again.

Say what the run costs in subagents, then ask the user once (`AskUserQuestion`, recommendation first):

- **Scope:** all dimensions of [briefs.md](briefs.md) (recommended), or the ones the user names.
- **Research:** stack practice plus the reference products of the latest review (recommended), other products, or none.
- **Build:** the branch the plan's work happens on, the branch it builds on (also the base for `npm run quality:change`), and whether a wave ends with a push and a green CI. The plan repeats these answers; the orchestrator must not have to guess them.

Done when: you have the range, the dimensions, the products and the three build answers, and a list of what the last plan left open.

## 2. Baseline

Before any subagent starts, measure the resource budget and current load using the repository instructions. Bound concurrency and worker counts to that budget. If it does not cover one `npm run check` now, say what else is running and wait or ask.

- `node .claude/skills/foundation-review/baseline.mjs` for the counted numbers.
- `npm run check`, output to a file in the scratchpad; note the duration. A run that dies for lack of memory is a finding: run the tests again with fewer workers (`npx vitest run --coverage --maxWorkers=<k>`), and record the `k` that passes and its peak memory.
- From the check's output: tests passed and skipped, the built entry size, and fallow's dead code, cycles, boundary findings, functions above threshold and clone groups.

Done when: every number of the latest review's "Numbers" table has today's value beside it, or a note that it is no longer counted and why (a measure a lint rule now holds at zero needs no count).

## 3. Review and research

Use independent read-only reviewers and researchers within the measured resource budget and the session’s delegation rules. If delegation is unavailable, trace the same paths directly and state the limit. Each gets a brief built from [briefs.md](briefs.md). You run nothing heavy meanwhile.

A report without path:line evidence or without the cost-of-change counts goes back to its author once (`SendMessage`). A dimension whose reviewer fails or stays weak after that is named under the review's limits.

Done when: every subagent has reported or is accounted for under the limits.

## 4. Verify

Before a claim enters the review:

- Open the cited lines of every `high` finding and of every finding that would become a `bug` package. A claim the code does not bear is dropped. One that needs a running app, a Mac or Windows to confirm is relabelled *inferred*. Everything else keeps its reporter's label.
- Where two reports disagree, read the code and decide.
- A researcher's claim about what a third party supports (an API, a protocol, a version) that rests on one secondary source becomes a `research` package, never a build package.
- Search `.scratch/*/issues/` for each finding. A ticket that is still to be built (not `resolved`, `archived` or `wontfix`, not in the review column) covers the finding: cite it. A ticket in the review column or `resolved` claims a fix: the finding stands, as "fixed to the letter", with the ticket named.

For each architectural claim separate the target, behaviour on the base commit and behaviour on the reviewed commit. Record the path from authoring to execution, the authority at the effect boundary, and what invalidates the evidence. A ticket in review or a green removal probe alone cannot prove runtime isolation. Count the initial infrastructure separately from the next consumer. Apply the negative cases in [the guide](../../../docs/howto/architektur-pruefen.md) to the changed boundaries.

Then cut. Keep what makes the codebase wrong, unsafe or expensive to change; drop taste. A suggestion that adds an abstraction must remove more than it adds.

Done when: every kept finding carries a label and a severity, every `high` one was opened by you, and the verdict fits in at most five points ordered by weight.

## 5. Write the review

`docs/review/foundation-review-<n>.md`, in the language and section order of the latest review (English so far): status line (date, commit, branch); how it was made; verdict; numbers against the last review; the status of each of its findings (in depth, to the letter, open); defects and risks by weight; what a change costs today (the Messlatte table); open seams and areas; research (per source: already in place, worth adopting with the smallest version, not adopting and why, where the local app is stronger); what to keep; limits (systems not run, what is inferred, what rests on secondary sources, dimensions without a usable report).

Every finding carries path:line and its label. Each recommendation names the smallest fix, its owner and a falsifiable check. Include a target/current/gap table with one real second-consumer change and one evidence lifecycle. Name untested paths explicitly. Separate static estimates from observed behaviour and test outcomes.

Done when: every finding of the last review has a status, every number has its predecessor beside it, and the limits name everything you did not run or reproduce.

## 6. Write the plan

Name it with one German word for what it does (the earlier ones: Fundament, Politur) that no file under `.scratch/architecture/specs/` has. Follow [plan-format.md](plan-format.md): it holds the sections, the order of the waves, the shape of a work package and the checks that close the plan. Link the plan from `.scratch/architecture/spec.md` and from the review's intro.

Done when: the four checks at the end of `plan-format.md` pass.

## 7. Hand over

Report to the user: the verdict's points, what the research adds, the decisions that wait for them with your recommendation, the limits, and the paths of both files. Commit only when they ask.

Close the reply with the kick-off prompt, in a fenced block the user can copy whole, as the last thing in the message. It is German like the plan and carries only what a session needs to start; the rules stay in the plan. Fill the brackets from the plan:

```text
Führe den Plan `.scratch/architecture/specs/<name>.md` als Orchestrator aus.

Lies zuerst seinen Abschnitt „Für den Orchestrator“ ganz und halte dich daran: Er nennt, was
sonst zu lesen ist, die Branches, die Regeln für Tickets, Unteragenten und Prüfungen.
Der Review dazu: `docs/review/foundation-review-<n>.md`.

Beginne mit Welle <erste Welle>: Ressourcen messen, die Tickets der Welle anlegen, die
Unteragenten starten. Arbeite Welle für Welle bis einschließlich Welle <letzte ausgearbeitete
Welle> und halte danach an; die späteren Wellen schneidet eine frische Session neu zu.

Offene Entscheidungen stehen unter „Entscheidungen für einen Menschen“. Pakete, die von einer
abhängen, warten; alles andere läuft weiter. Frag mich nur, wenn der Plan eine Entscheidung
nicht trifft und du sie nicht in seinem Rahmen selbst treffen kannst.

Nach jeder Welle: „Stand nach Welle N“ im Plan und ein kurzer Bericht an mich (fertig, offen
und warum, Ergebnisse der Prüfläufe).
```

When the user settles a decision during the hand-over, enter it in the plan's table, so the prompt stays as it is.

Done when: the reply ends with the prompt, both of its paths exist, and its two wave numbers match the plan (first wave, last wave written in full).
