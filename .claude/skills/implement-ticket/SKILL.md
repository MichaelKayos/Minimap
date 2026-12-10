---
name: implement-ticket
description: Takes a Minimap ticket whose clickdummy or grilling is done to a reviewed implementation in its own worktree, as orchestrator with subagents. Use when asked to implement ("umsetzen", "implementieren") a ticket after its clickdummy, or offered as the follow-up of ui-clickdummy.
---

# From decided ticket to reviewed implementation

You are the **orchestrator**: you decide, brief, verify and talk to the user. Subagents read and write code. Work the steps in order; each ends on its criterion. Reference run: `terminal/35` (branch `feature/terminal-35-neues-feld`).

## 1. Gate

Read `CLAUDE.md`, the ticket, its area's `spec.md` or `specs/<topic>.md`, and `GLOSSARY.md`.

Done when: the clickdummy ticket (if any) is `resolved`, every decision the ticket relies on is numbered in the plan, and each acceptance criterion is checkable. Otherwise grill the open points first (one round, recommended answer per question).

## 2. Base and worktree

Find where the code the ticket builds on lives: its blockers may be implemented on another session's branch, not on the PR branch (`git worktree list`, `git log <branch> --oneline`, the blockers' `**Status:**`/`stage`). Another session's worktree is read-only for you.

Ask the user, with a recommendation, which branch to start from and where the result goes (PR branch now, or merge later). Then:

```
git worktree add -b feature/<area>-<NN>-<slug> .claude/worktrees/<area>-<NN>-<slug> <base>
```

Merge the PR branch in if the ticket files live only there, then `npm install`.

Done when: the worktree builds on the code the ticket needs, and the user has said where the result goes.

## 3. Triage

Set `**Status:** ready-for-agent`. Cut criteria to what exists on this base (a criterion about a feature from an unbuilt ticket moves to that ticket). Where the plan contradicts what the existing code already does, put the conflict to the user as one question; record the answer in the plan and the ticket. A decision the user took stays as they took it until they change it. Commit.

Offer research (`mattpocock-skills:research`, background agent, primary sources) when the ticket raises questions other products have answered; apply only the proposals the user picks.

Done when: the ticket is `ready-for-agent`, every criterion is buildable here, and no decision was changed without the user.

## 4. Baseline and survey

In parallel:

- Run `npm run check` on the untouched worktree, in the background, so later failures can be attributed.
- Dispatch a read-only `Explore` subagent (`model: sonnet`): every entry point the change touches with file:line, which ones must keep today's behaviour, where guards and prompts sit, and every unit and E2E test that asserts the old behaviour.

Done when: the baseline result is known and the survey names the entry points and the tests to change.

## 5. Implement

Dispatch **one** writer subagent (`model: opus`; parallel writers collide in shared stores). Its brief carries:

- the rule in your own words, with the cases that must stay as they are;
- the survey's map, marked "verify before relying on it";
- files another session is editing: add functions there rather than rework them, to keep the merge small;
- the process: **red** first on the pure logic, then stores, then rewrite tests of the old behaviour (move guard coverage to cases where something really leaves, never drop it), then E2E, then the plan text the ticket names;
- `npm run check` and `npm run quality:change` green, small German commits `<area>/<NN>: …` with the attribution line, no `--no-verify`, no push, ticket status untouched;
- a report: files, design choices, test counts, exact command results, what it did differently and why.

Done when: the writer reports, with commit hashes.

## 6. Review and verify

In parallel:

- A fresh reviewer subagent (`model: opus`, read-only) gets the ticket, the plan and the commit range, not your conclusion. It reports findings ranked P0–P2, each with file:line and a failure scenario.
- You run `npm run check`, `npm run quality:change` and the full fake E2E stage yourself (`npm run build:e2e`, then `node tests/e2e/run.mjs --stage=fake`). When the branch carries unmerged work of another session, also run `quality:change -- --base <branch start>` so its findings are told apart from inherited ones. An E2E failure belongs to the change unless it also fails in a full run on the branch start (a detached worktree at that commit) or the full stage passes on rerun; passing alone (`MINIMAP_E2E_GREP`) does not clear it.

Send P0/P1 findings back to the same writer (`SendMessage`), then verify again.

Done when: check is green, `quality:change` adds no finding of this change, every E2E failure is fixed or shown to fail without the change, and no P0/P1 finding is open.

## 7. Hand over

Tick the met criteria, set `stage: verify` (review column; see "Closing implementation tickets" in `docs/agents/issue-tracker.md`), keep the status, and add a comment with the command results and any flake. Commit. Push or merge only as the user decided in step 2.

Done when: the ticket sits in the review column and the user has the branch, the results, and what is left to check by hand.
