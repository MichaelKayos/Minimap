---
name: final-check
description: Reviews the design of a finished change before it merges - abstractions, seams, interfaces, patterns, duplicated code, repeated work and room to extend - reports a few proven findings, and builds the ones the user picks in the same pull request. Use at the end of a pull request or feature, or when asked for a last design look ("/final-check", "Abschluss-Check", "haben wir die richtigen Abstraktionen", "doppelter Code", "ist das wartbar").
---

# Final design check of a change

A change can be correct and green and still leave the codebase harder to work in. This check asks one question: **will the next person who changes this find one obvious place to do it?** It covers the change and the code it touches. Bugs are the job of `code-review`, features working together of `integration-review`, the whole repository of `foundation-review`; a bug found on the way is still reported, first.

Arguments: `final-check [pr|branch|range|path]`; without one, the current branch against `origin/main`. Steps 1 to 4 only read. Run the steps in order; each ends on its criterion.

## 1. Set the scope

`git fetch origin main`, then `git diff --stat origin/main...HEAD` and `git status --short`; uncommitted changes count. Read `docs/architecture.md` for the layers touched, the ADRs and the plan or tickets the change names, and `docs/howto/` for its kind of change.

Add the **neighbours**: callers of what changed, and existing modules that do something similar.

Done when: you have the changed modules, their neighbours, and the decisions (ADR, ticket) that already settle a question. A settled decision is no finding.

## 2. Look through seven lenses

Read the code itself, not only the diff. For a large change, one read-only subagent per group of modules, each with all lenses.

| Lens | Ask | Typical sign |
| --- | --- | --- |
| **One owner** | Is each rule, list and decision in one place? | two tables over the same keys, two routes for the same act |
| **Duplicates** | Does this exist already, here or in `src/shared`? | the same schema, walk or helper under another name |
| **Repeated work** | Is the same thing read, listed or computed again? | a query per item, a second look right after the first |
| **Interfaces** | Is the interface smaller than what it hides? | a flag that switches behaviour, callers splitting and joining arguments |
| **Seams** | Do layers and ports sit where the architecture puts them? | a rule in a component, a path rule outside its adapter |
| **Extending** | What must be touched to add the next case, and what fails if one place is forgotten? | a new row that nothing demands, a silent default |
| **Weight** | Can something go? | an abstraction with one user, a state nobody reads, a comment that explains a detour |

`npm run quality:change` finds copied text and unused code. The lenses look for what it cannot see: the same **meaning** in different words.

Done when: every changed module was read under every lens.

## 3. Prove each candidate

For each candidate, name the places (`file:line`), what it costs today or with the next change, and the smaller form. Then try to refute it: look for the reason in comments, tests, ADRs and `git log -S`. Two pieces that look alike but change for different reasons stay apart; a needed fresh look (before deleting, after waiting) is no repeated work.

Follow the consequence to the user: two tables that drifted apart may already lose data. That makes it a bug, and it goes on top.

Done when: every candidate is proven with places and cost, or dropped with its reason.

## 4. Report

In the user's language, at most seven findings, most valuable first:

| # | Finding | Places | Cost | Smaller form | Effort | Now or later |

Below it: what is good and should stay, in two or three lines; what looked like a duplicate and is none, with the reason. No findings is a valid result; do not fill the table.

**Now** is what this change brought in, what loses data, or what gets dearer after the merge. **Later** is older code and anything that would double the diff. Then ask which to build, with your recommendation. If the user already said to do all, go on.

Done when: the user has the report and has picked.

## 5. Build the picked ones

On the branch of the change, one finding per commit:

- Behaviour stays the same unless the finding is a bug; a bug gets a failing test first. Existing assertions stay; when one must change, say why.
- Remove the old way completely: names, exports, docs, tests of the old form.
- Fewer places or fewer lines than before. If a fix adds more than it removes, reconsider it.
- Files that do not overlap may go to parallel writers, as `implement-feature` describes.

**Later** findings become `needs-triage` tickets in their area (`docs/agents/issue-tracker.md`), if the user agrees.

Done when: each picked finding is committed, and the docs that described the old form are right again.

## 6. Check and keep the lesson

Run `npm run check:fast -- origin/main`, `npm run quality:change` and the affected E2E (`npm run build:e2e`, `node tests/e2e/run.mjs --affected`). Before the push, `npm run check:push`; after it, the green CI run of that commit counts.

If the same kind of finding came up before (search `docs/retros/`, `docs/review/` and the tickets), propose the one rule, type or lint that makes it impossible: a type that demands the row, a lint under `tests/lint/`, a line in a recipe. Change `AGENTS.md` or a lint only on the user's yes.

Done when: the checks are green or each failure is explained, and the report says what was built, what became a ticket and what was left, with the reason.
