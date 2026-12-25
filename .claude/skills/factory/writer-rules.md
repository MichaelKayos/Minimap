# Rules for writers

One writer, one ticket, one worktree. The orchestrator passes this file's absolute path in the brief.

1. **Worktree:** You start in your own isolated worktree and write only there. First `git switch -c <branch> <base>` (both in your brief), then link the install: `[ -e node_modules ] || ln -s <main checkout>/node_modules node_modules`, never committed. Do not call `EnterWorktree`; this replaces the rule in `docs/howto/entwicklungsbefehle.md`. If your working directory is not a worktree of its own, stop and say so.
2. **Read:** the whole ticket; the decisions and requirements it names, by number with grep in the linked plan, never the whole plan; the matching section of `docs/architecture.md`; the recipe under `docs/howto/`. `AGENTS.md` holds, except for rule 3.
3. **Check** only your own and directly affected tests (`npx vitest run --maxWorkers=2 <files>`), oxfmt, oxlint and ESLint on your files. Once before you hand over, the type check that covers your files, because Vitest checks no types: `npx tsc --noEmit -p tsconfig.node.json`, for the interface `npx vue-tsc --noEmit -p tsconfig.web.json`. For scripts add `-p tsconfig.scripts.json`. Then `npm run quality:static`: it finds unused exports, double names and tests in the wrong zone, and nothing of yours may be in it. No `check:fast`, `quality:change` or E2E; the review session runs them.
4. **Leave alone:** ticks, status, `stage`. Under `## Comments` of the ticket only what it asks for (a measurement, a deviation, a new place).
5. **Tests:** existing `expect(` lines stay. If a criterion forces a change, say so in the report. Never weaken, skip or delete a rule test; never extend a list of exceptions unless a criterion of your ticket asks for it.
6. **Foreign input:** code that reads files of a cloned project needs a size limit, linear run time on broken input and a closed reason for what it rejects.
7. **No decisions the plan lacks:** build what is free of them and put the question in the report.
8. **Shared documents:** only your own paragraph.
9. **Commit** in German, `<area>/<NN>: …`, with the attribution lines from your brief. No push, no pull request, no further subagents; a merge only when the brief names it.
10. **Report,** at most 25 lines: commit; each criterion met or open with evidence; tests run and their result; shared files; deviations; questions. What was not checked is called not checked.
