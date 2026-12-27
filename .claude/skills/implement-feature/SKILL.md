---
name: implement-feature
description: Builds every ticket of a designed feature in one run, as orchestrator with parallel subagents in waves, then verifies, reviews and polishes the whole up to the review column. Use when the user approves a clickdummy or grilling and wants the whole feature built now ("Feature komplett umsetzen", "alle Tickets umsetzen").
---

# Build a whole feature after its design is approved

You are the **orchestrator** for a whole area: you plan, brief, merge, verify and talk to the user; subagents read and write code. The run has two halves. **Build** goes in **waves**: every ticket whose blockers are built goes into the same wave, each with its own writer in its own worktree, checked only with cheap, local checks. **Finish** happens once, on the integrated branch: the expensive test runs, a broad review, fixes, then an improvement and polish pass. The user approves once at the start and then gets a finished branch, so work through to the end and ask only for real decisions.

`implement-ticket` (`.claude/skills/implement-ticket/SKILL.md`) is the per-ticket reference for briefs and reports; this skill replaces its order, worktrees and test timing.

## 1. Plan the waves

Read `CLAUDE.md`, `docs/architecture.md`, the area's `spec.md`, `GLOSSARY.md` and every ticket under `.scratch/<area>/issues/`. The build set is every open ticket of type `task` or `bug` that is not `needs-triage`, `needs-info` or `wontfix`; prototypes and research stay out. A blocker in another area that is not `resolved` and not in this run parks its ticket and everything that depends on it.

Cut the set into waves: wave 1 holds the tickets with no blocker inside the run, wave n the tickets whose blockers all sit in earlier waves. Then look at **overlap**: two tickets of one wave that rewrite the same store, component or contract file conflict on merge; move the smaller one to the next wave, or give both writers the rule "add functions there, rework nothing". **Too big for one writer** is a ticket that shows two of these: more than about eight criteria; more than two layers with new behaviour in each (main process, contract, UI); more than about 15 files to touch; parts that could be accepted on their own. Cut it with `slice-tickets` before the wave starts, in vertical slices with their own criteria; the slices keep the ticket's requirements, and the old ticket names them. When it can't be cut, give it to one writer in stages, each ending in a commit and a report, with a fresh writer for the next stage. A writer whose context was compacted twice gets no further work: a fresh one takes over from its commits.

How many writers run at once follows the **resource budget** (`CLAUDE.md`), measured now; a wave wider than the budget runs in batches.

Done when: you have a table of wave, ticket, blockers, files it will touch (from a quick read), writer model, and parked tickets with their outside blocker, and each ticket passes the gate of `implement-ticket` step 1 (decisions numbered, criteria checkable). Gaps go to the user as one grilling round before anything is built.

**Newly used capabilities.** Take the list `Neu genutzte Fähigkeiten` from the plan (`technical-discovery` step 3); when it is missing, make it now from the tickets, by the same rule. Wave 1 does not start while an entry is `offen`: do its trial run in the real app first (`live-check`), or take it to the user when only they can. A failed trial run becomes a ticket for the gap that blocks every ticket needing the capability; then cut the waves again. "None" is a valid list, written down.

When the area has a Werkbank clickdummy (`.scratch/<area>/prototype/<topic>/` with `main.ts` and `.vue` drafts), its drafts move to `src/` as they are (see `implement-ticket` step 1) rather than being rewritten; name the draft file in the brief of the ticket that builds the screen.

## 2. Agree once

Show the table and ask with `AskUserQuestion`, a recommendation first:

- **Base and destination:** a branch `feature/<area>` in `.claude/worktrees/feature-<area>`, from the branch the design work lives on, with its own draft pull request so CI runs the expensive checks of step 5 (recommended); or build directly on the PR of the design work. A feature branch without a pull request pushes the expensive checks onto this machine (`npm run check`, about 10 GB).
- **Scope:** all tickets of the table (recommended) or a subset.

Done when: the user has answered both; these answers stand for the whole run.

## 3. Feature worktree

For a feature branch, open it with `start-pr "<feature title>" in-development` (branch `feature/<area>`, base the design branch): worktree, record and draft pull request in one; merge in the design branch if the tickets live only there. On the design PR, move it to `in-development` with `stage-pr`. Either way, the PR the run builds on is in `stage:in-development` from here.

The **baseline** of the run is the merge base with `origin/main` (`git merge-base HEAD origin/main`), or with the design branch while that is not merged. It moves each time main comes in, so commits from main never count as the run's own. Start a survey per wave-1 ticket in parallel (`Explore`, `sonnet`): entry points with file:line, behaviour that must stay, tests that assert the old behaviour.

Done when: the worktree builds, its PR is in `stage:in-development`, every wave-1 ticket has its survey, and every newly used capability has a result or a reason (step 1).

## 4. Build in waves

For each wave:

1. **Worktrees:** one per ticket from the current head of the integration branch. On a PR: `npm run worktree:add -- --pr <n> <area>-<NN>` (branch `pr-<n>/<area>-<NN>` from the PR's head branch); otherwise `npm run worktree:add -- feature/<area>-<NN> --from feature/<area>`. Add `--install` if the ticket changes `package.json`. `npm run worktree:list -- --pr <n>` shows them all.
2. **Writers in parallel**, one per ticket, briefed as in `implement-ticket` step 5, with these changes: its own worktree only, entered as its first step (see **Writers and worktrees** below); red first, then the code; checks are `npm run check:fast` and the unit tests of the touched files (`npx vitest run <files>`), never `npm run check`, E2E or coverage; small German commits `<area>/<NN>: …` with the attribution line; report files, design choices, tests, results, deviations. Writer model: `opus`; `sonnet` for a ticket that only changes text, docs, catalog entries or one small file.
3. **Read the last CI run**, if the PR has one, and wait for it. Red: fix it and push the fix (point 6) before anything of this wave is merged.
4. **Merge** each finished branch into the integration branch, smallest ticket first: `npm run worktree:merge -- pr-<n>/<area>-<NN>` (merges into the head branch's worktree, then removes the part's worktree and branch), or `git merge` into `feature/<area>`. A conflict goes back to the writer of the later branch (`SendMessage`) to rebase and resolve in its worktree. After the wave, run `npm run check:fast -- <head before the wave>` on the feature branch; a red result goes to the writer whose ticket caused it.
5. **Bring in main:** `git fetch origin main` and merge it into the integration branch after every wave, so conflicts stay small. A conflict in a file of this wave goes to the writer who knows it; any other the orchestrator resolves so that both sides keep their behaviour, and a conflict that needs a product decision goes to the user. Then `npm run check:fast -- <head before the merge>`.
6. **Push**, only when both hold: `npm run check:push` is green on the exact commit, and the result of the previous CI run was read (point 3). This holds for every push of the run, also for a small fix after a merge. The push lets CI run on the PR.
7. **Record:** set `stage` to the build column (a ticket without frontmatter gets one: `---\nstage: build\n---` above the title), add under `## Comments` the commits and "gebaut in Welle n, Prüfung am Ende". Remove the wave's worktrees and branches once merged: `npm run worktree:remove -- feature/<area>-<NN> --delete-branch --base feature/<area>` (it unlinks `node_modules` first). Start the surveys for the next wave while you merge this one.

Inside the run, a merged ticket counts as built for the tickets that depend on it. A ticket that stays red after two fix rounds is parked with its reason, and everything depending on it with it; the rest goes on. A real product decision that comes up mid-run goes to the user as one question while independent tickets keep going.

**Writers and worktrees.** `git worktree add` does not change where an agent may write: a hook blocks Write and Edit outside the session's own worktree, and every shell call starts in that worktree again. Without these lines in the brief, a writer works in the orchestrator's checkout:

- First step: load `EnterWorktree` (`ToolSearch select:EnterWorktree`) and call it with `path` set to the writer's worktree. It switches only that agent. If it is refused, the writer stops and reports the refusal.
- Every shell call starts with `cd <worktree> &&`; every file path is absolute under the worktree; no other worktree is touched, `node_modules` is never deleted.
- Redirected output goes to `artifacts/logs/`, scratch files to `artifacts/tmp/`, both inside the writer's worktree.
- `npm run check:fast` with `MINIMAP_TEST_WORKERS` sized to the budget. A test that times out under load and has nothing to do with the ticket is re-run alone; the report gives both results.

State lives in the tickets (`stage`, `## Comments`), the branches and the commits; after a context reset, re-read them and continue with the first wave not yet merged.

Done when: every ticket is merged into `feature/<area>` or parked with its reason, and `npm run check:fast` is green on the feature branch.

## 5. Verify the whole

First bring in `origin/main` once more, as in step 4, point 5: a green result counts only for the state it ran on. Then the expensive runs, once, on the integrated branch. They come from CI of the pushed branch: locally run at most `npm run check:fast -- <baseline>`, `npm run quality:change` (`-- --base <baseline>` on an unmerged design branch), the affected E2E specs (`npm run build:e2e`, then `node tests/e2e/run.mjs --affected=<baseline>`) and `npm run check:push`, push `feature/<area>` to its pull request (a draft is enough) and wait for its gate: `Entwurf grün` on a draft (build, affected unit tests, Linux E2E of the affected specs), `CI grün` on a ready one. Without a pull request to push to or on request, run `npm run check` and the full fake E2E stage (`node tests/e2e/run.mjs --stage=fake`) locally instead, side by side only as far as the resource budget allows. Attribute every failure: it belongs to the run unless it also fails on the baseline (a detached worktree at that commit, run only now), or the full stage passes on rerun (a flake, noted). Send each failure to a fixer (`opus`, a fresh agent briefed with the failure, the ticket and the commits, or the original writer if it still has context), one at a time on the feature branch.

Done when: the CI run (or, without CI, check and E2E) is green or matches the baseline with every difference explained, and `quality:change` adds no finding.

## 6. Review the whole

Run fresh, read-only reviewers in parallel (`opus`), each given the tickets, the spec and the commit range, not your conclusions:

- **Spec**: every acceptance criterion of every ticket, met or not, with file:line.
- **Integration**: what the tickets do together: shared stores, contracts, IPC, a flow that crosses tickets, behaviour that had to stay.
- **Standards**: `CLAUDE.md` and `docs/architecture.md` (layers, results not exceptions, Valibot at the edges, UI text from the catalogs, German comments and tests).

Each reports findings ranked P0–P2 with file:line and a failure scenario. Fix P0 and P1 one at a time on the feature branch, with `npm run check:fast` after each fix. Hand them out in parts, each a handful of findings around the same files with its own commits, never the whole list to one writer.

Done when: no P0 or P1 is open, and every P2 is fixed or listed for the user.

## 7. Improve and polish

One pass over the whole change:

- **Code:** the `simplify` skill on the range since the baseline: reuse, duplication between tickets, names, dead code.
- **UI** (when the feature has screens): run the app (`run` skill), screenshot each new screen at 1280 and 1030 px against the area's clickdummy and `DESIGN.md`; fix gaps with the `impeccable` skill (`polish`). The screen follows the clickdummy unless a decision in the spec says otherwise.
- **Texts:** UI text and docs in the app's tone, nothing explanatory in the UI.

Then run the expensive checks of step 5 once more.

Done when: the pass is committed and pushed, and its CI run (or, without CI, `npm run check` and the fake E2E stage) and `quality:change` are green again.

## 8. Hand over

Tick the met criteria of each ticket, set `stage` to the review column, keep the status, and add a comment with the final command results, flakes and what to check by hand. Commit and push. The PR stays in `stage:in-development`; `prepare-pr-review` takes it to `in-review`. Merge only as the user decided in step 2.

**Main moved after the green run.** Compare `git diff --name-only <merge base>..origin/main` with the files of the run before merging the PR:

| New on main | Run again |
| --- | --- |
| only tickets, docs, records | `npm run check:push`, which also finds an ADR number that main took meanwhile (`docs/agents/domain.md`) |
| code, no conflict, no shared files | `npm run check:push`, then the CI run of the merge commit |
| a conflict, shared files, or a contract, catalog or budget both sides changed | also the unit tests and E2E specs of the affected flows |

The review of step 6 is repeated only for code that a conflict resolution rewrote.

Report one table: ticket, wave, result (review column or parked, with reason), writer model, commits. Then the branch and worktree path, the commits behind `origin/main` (`git rev-list --count HEAD..origin/main` after a fetch), the final command results, the P2 findings left open, what to check by hand (flows no test covers, screens against the clickdummy), and the next step: a review session per ticket, then the merge.
