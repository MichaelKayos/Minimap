# Format of the plan

The plan is a spec of the area `architecture`: `.scratch/architecture/specs/<name>.md`, German, starting with the `title` and `description` frontmatter that `docs/agents/issue-tracker.md` defines for a `spec.md`, and linked from the list in `.scratch/architecture/spec.md`. Its reader is an orchestrator in a fresh session who knows nothing of this one. It holds **work packages**, and the orchestrator turns each into a ticket when its wave begins: the owner can still edit the plan before a ticket exists.

Worked example: `.scratch/architecture/specs/politur.md`, built in waves from 9 December 2026. Its section "Für den Orchestrator" is the form to take. Its branches, push target, CI gate, ticket numbers and machine limits were decisions and measurements of that run: each is set anew here, from the answers of step 1 and the baseline of step 2. Its "Stand nach Welle N" sections show what an orchestrator needed that the plan had left open; close those gaps in the new plan.

## Sections, in this order

1. **Intro.** The review it rests on (link, date, commit), what stays in force (ADRs), and the two or three guiding ideas that distinguish this plan from the last.
2. **Für den Orchestrator.** Four blocks, as in the example:
   - *Vor dem Start:* what to read; the working branch, the branch it builds on and the base for `npm run quality:change` (the user's answers from step 1, with the date); tickets created per wave, when the wave begins, one per package, in the package's area with the next free number, in the tracker's format, German, "Was", "Abnahme" and "Blockiert von" taken over and "Bezug" naming the review section; the ticket number then entered beside the package in the plan.
   - *Beim Arbeiten:* one commit per ticket; writers check with `npm run check:fast` and targeted tests, the coordinator runs `npm run check`, `npm run quality:change`, E2E and the reviews once per wave on the merged state, and only then are criteria ticked and tickets moved to the review column; worktrees made by hand from the working branch; a finding the review marks *inferred* is reproduced first, and one that cannot be reproduced ends with that statement in the ticket and without a change; an abstraction the plan does not name is not built, and a writer who sees a package create more ceremony than it removes stops and reports; what only a person, a Mac or Windows can settle stays an open criterion with a comment.
   - *Unteragenten und Modelle:* the coordinator plans, merges and verifies and writes no feature code; one writer per package on the model of the table's column; how many run at once follows the current repository resource budget, measured when the wave starts; packages that share files run one after another; two reviewers per wave (standards and spec).
   - *Am Ende jeder Welle:* the applicable checks from the current repository instructions green, with the output of a red run as a comment in the ticket it concerns; push and CI gate as the user decided in step 1; the recipes in `docs/howto/` and `docs/architecture.md` true again; a new column in the Messlatte; a section "Stand nach Welle N" (done, left open and why); and the wave after which the orchestrator stops for the re-cut (see "Order of the waves").
3. **Messlatte.** A table `Maß | Heute | Ziel`: the cost-of-change counts and the baseline numbers the plan means to move. Every goal is a number or a yes/no that a command or a count can show.
4. **Wellen.** Per wave one sentence on why it comes here, a table `Paket | Titel | Bereich | Art | Größe | Blockiert von | Modell`, a line on which packages run side by side and which share files, then one block per package.
5. **Entscheidungen für einen Menschen.** A table `Ticket | Frage | Empfehlung`: open decision tickets and new questions, each with the review's recommendation.
6. **Vorhandene Tickets, die dazugehören.** Tickets still to be built that a package implements, builds on or supersedes, and the unbuilt packages of an unfinished earlier plan. A finding such a ticket covers gets a line here and no package.
7. **Bewusst nicht Teil.** What the research or the reviewers suggested and the plan leaves out, each with its reason.

## Order of the waves

- **0: the verification loop and cheaper guards.** A check that does not run on the machine, takes too long or breaks on a file move taxes every later wave.
- **1: defects and risks.** Small and independent.
- **2 and following: structure**, in strands that touch different folders so they can run side by side (files, shell, sessions, contract; then the renderer, after its file moves have gone first and alone).
- **Last:** whatever waits for a measurement or a person's decision. The measuring itself is an early `research` package.

Write full packages for the waves whose ground is known today, usually 0 to 2. The later waves rest on code the earlier ones rewrite: give them as an outline (goal, strands, the Messlatte rows they move, candidate packages by title), and have the orchestrator stop after the last detailed wave, so that a fresh session cuts the rest against the state reached then. Politur did this after wave 2 ("Zuschnitt").

## A work package

```markdown
### 2.3 Wächter über den Zusammenbau; ein Helfer fürs Folgen

Bezug: Review 5.3. **Was:** <what changes and where, in three to six sentences; and what it removes>

**Abnahme:**
- [ ] <a criterion a command, a count or a probe can show>
```

- **One ticket's worth.** One writer, one commit series, one review. A package of size L that splits by folder becomes two.
- **Art** is the tracker's type. A `bug` starts with the failing test. A `research` package measures or reads and builds nothing; its criterion is the result and a proposal in the ticket.
- **Bereich** is the product area the change belongs to (`issue-tracker.md`), not always `architecture`.
- **Modell:** `opus` where a seam is cut anew, where concurrency or sessions are touched, or where the result is a template for other agents; `sonnet` where "Was" already gives the way (tests, small hardening, measurements, changes after a pattern).
- **"Was" names what goes.** A package that introduces a list, a mapping or a helper says which copies, special cases or hand-kept lists it deletes.
- **Abnahme is checkable and exhaustive.** Criteria that worked in the example: a probe ("an entry without a handler fails `npm run typecheck`; probe discarded, result in the ticket"), a count with its value before and after, "no caller outside the adapters", a named E2E file still green.
- **Blockiert von** lists packages by number and existing tickets by `area/NN`. Two packages that rewrite the same file are ordered, or the line under the table says how the file is shared.
- **Evidence stays in the review.** The package cites the section; path and line live there.

## Architecture and verification in each package

Name the owning layer, the contract being reused, and the smallest change a second consumer would have to make. For stateful work include the shutdown path, migration or rollback, one refused operation and the observable result. Identify the evidence that must be refreshed after a change. List any remaining manual acceptance separately. Follow the repository's current ticket rules for verification, review and closure.

## Before the plan is done

- Every finding of the review is in a package, in an outlined wave, in "Entscheidungen", in "Vorhandene Tickets" or in "Bewusst nicht Teil".
- Every row of the Messlatte is moved by at least one package or outlined wave, and a detailed package's criteria say how the new number is counted.
- The blockers form no cycle and name no package of a later wave.
- Every relative link resolves.
