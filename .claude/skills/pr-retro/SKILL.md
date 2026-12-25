---
name: pr-retro
description: Holds a retrospective on a pull request from the agent sessions that built it: finds its Claude Code sessions, worktrees, commits and CI runs, counts the friction (failed and repeated commands, rejections, interruptions, compactions, red CI, corrections), reads the sessions only at those points, interviews the user, and writes `docs/retros/<id>.md` with improvements to process, tooling and docs ranked by impact and effort; the picked ones become `needs-triage` tickets. Use after a PR is done or merged, or when asked for a retro or lessons learned on one ("Retro zum PR", "was lief schief", "was können wir besser machen", "Prozess verbessern").
---

# Retrospective on a pull request

A retro asks how the PR got built, not what it built: where the agents and the user lost time, and which skill, script, doc or CI step would have saved it. Its evidence is the sessions, and they stay on this machine: the retro, the tickets and every commit carry findings in your own words, never transcript text; a quote from the user only with their yes in this run; no names, account data or home paths. Arguments: `pr-retro [pr]` (record id, GitHub number or branch; without one, the PR of the current branch as `continue-pr` finds it). Run the steps in order; each ends on its criterion.

## 1. Find the PR, its sessions and worktrees

Read the record `.minimap/pull-requests/<id>.md` (`npm run worktree:list -- --pr <n>` finds its worktree; a merged PR's part worktrees are gone, which is fine: sessions are found by branch). Then:

```bash
npm run pr:sitzungen -- <number|branch> [--also <branch>]… [--all] [--json]
```

The script (`scripts/dev/pr-sessions.mjs`) finds every Claude Code session under `~/.claude/projects/` with a line on the head branch or a part branch `pr-<n>/…`, or linked to the PR, folds in its subagents, and counts its signals. A session joins the PR at its first such line; earlier work in the same folder is left out. `auch:` names other branches a session touched after joining: writer branches without the `pr-<n>/` prefix belong to the PR (rerun with `--also <branch>`); anything else is mixed work, which the retro names. By default it searches the session folders of the main checkout and of the PR's worktrees (also removed `pr-<n>-*` ones); `--all` searches every folder of the repository, for sessions started in an unrelated worktree. By default, sessions of other providers (Codex, Gemini) are not counted, so ask the user in step 4 whether any took part.

Optional for mixed work only: when the user requests Codex usage, add `--codex` to include local aggregates from active and archived sessions (see `docs/agents/codex.md`). Keep uncertain project totals separate and never copy raw logs or identifiers into the retro. The Claude steps stay the same.

`--json` adds per session the times of its failed tool calls (`errorTimes`), the way into the transcript for step 3.

Done when: you have the session list, and every branch under `auch:` is either added with `--also` or named as foreign.

## 2. Gather the signals

Beside the script's counts (sessions, active minutes, messages and corrections, tool calls, failures, rejections, interruptions, compactions, slow tools, repeated failing commands, skills, subagents, commits and merges, CI runs, reviews), collect:

- **Tickets:** `## Comments` of each ticket under `## Tickets` of the record: red runs, returned reviews, notes the writers left.
- **Record:** `## Kommentare` and `## Übergaben`: decisions, hand-overs, stage moves back.
- **CI:** for the red runs, which job failed (`gh run view <id> --json jobs`); `npm run ci:fehler -- <number>` for E2E cases.
- **Git:** `git log --oneline origin/main..<head>` for fix-up and revert commits and how often `main` came in.

Done when: you have one table of signals with a count or "keine" per row, and the three to five strongest friction points picked from it (a repeated failing command, a red CI run that came back, a stage moved back, a burst of rejections or interruptions, a compaction mid-task).

## 3. Read the sessions at the friction points

For each friction point, open only the session lines around it (search the JSONL by the session id, tool name or time; subagents under `<session>/subagents/`). Find what was tried, what failed, how long until it moved on, and what got it unstuck. Excerpts stay in your context.

Done when: each friction point has a cause in one sentence, and each cause is tagged **process** (order of steps, hand-overs, review loop), **tooling** (a script, check, hook, CI step or environment) or **docs** (a skill, `AGENTS.md`, a howto that was missing, wrong or ignored).

## 4. Interview the user

Ask with `AskUserQuestion`, up to four questions in one call, each with your reading as the first option:

1. **Langsam:** which of the friction points cost the user the most (the points as options).
2. **Gut:** what worked and should stay (two or three candidates from the signals: a skill that ran clean, a fast loop that caught a bug early).
3. **Fehlt:** anything the sessions don't show (other providers, work outside the sessions, waiting on people).
4. **Zitate:** may the retro quote the user's own words from the sessions; default no.

Done when: every question has an answer.

## 5. Write the retro

`docs/retros/<record id>.md`, in German, beside the reviews under `docs/review/`: it is project documentation for the team, read like a review and linked from the record. Keep it out of `.minimap/pull-requests/`, where every Markdown file is read as a record.

```markdown
# Retro: <PR-Titel>

`<record id>` · #<number> · <Datum> · Sitzungen <n>, Subagenten <n>, aktiv <h> h

## Signale
<the table of step 2, counts only>

## Was gut lief
## Reibung
<per friction point: what happened, what it cost, cause, tag process/tooling/docs>

## Verbesserungen
| # | Verbesserung | Datei | Art | Wirkung | Aufwand |
<ranked by impact, then effort; every row names the file to change: a skill under `.claude/skills/`, a script under `scripts/`, a doc, a CI workflow under `.github/workflows/`>
```

Add one line under `## Kommentare` of the record (above `## Kommentare auf GitHub`; create the section if missing): `- <YYYY-MM-DD> · <login> · Retro: docs/retros/<id>.md`.

Done when: every friction point of step 3 appears with its cause, every improvement names a file, and the record links the retro.

## 6. Turn the picked improvements into tickets

Ask with `AskUserQuestion` (multi-select) which improvements become tickets. For each pick, write a ticket in the area whose files it changes (`.scratch/<area>/issues/NN-<slug>.md`, next free number, format of `docs/agents/issue-tracker.md`) with `**Status:** needs-triage`, a criterion that makes the improvement checkable, and a link to the retro. Add the ticket paths to the retro's table.

Check the diff first: no transcript text, no quote without consent, no personal data. Then commit (`<area>: Retro zu PR <id>`) where it does not disturb the PR: on its branch while it is open and has no `done` (a new head after `prove-pr-done` would need a new proof and a green CI run); for a merged or `done` PR on a new branch from `main` (`npm run worktree:add -- retro/<id> --from origin/main`), or uncommitted when the user prefers. Push only when the user asks.

Done when: the picked improvements are tickets, the rest stay in the retro, and the commit is made or the user declined it.
