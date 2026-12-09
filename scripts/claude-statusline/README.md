# Claude Code status line

A status line for Claude Code, for working on Minimap. It is personal setup, not part of the app, and it changes nothing in Claude Code's configuration unless you install it yourself.

While everything is fine, it takes two lines:

```
Opus 5.5 · high │ Minimap on feature/fundament (clean, ↑2 to push) │ PR #42 ✓ approved
context 35% · session 18% until 17:40 · week 30% until Sat │ cache warm 4m left │ board 78 to review │ $1.23 · +120 −30 · 45m
```

When a limit or the context needs attention, it gets a row of its own:

```
Opus 5.5 · high │ statusline rework │ Minimap on feature/fundament (1 uncommitted) │ PR #42 ✗ changes requested
week 30% until Sat │ cache cools in 40s │ board 78 to review +3 new │ $1.23 · +120 −30 · 45m
Session limit  ███████▋░░░░  64%  resets 17:40 (in 3h 00m) · runs out in 1h 07m at 32%/h
Context        ██████████▍░  86%  125k tokens · auto-compact at 100% · nearly full – try /compact
```

- **Line 1, where you are:** model, effort level, `fast` and `no thinking` when they apply, the vim mode, the session's name and agent, the project, the branch with "clean" or the number of uncommitted files, commits to push or pull, the worktree, and the pull request (or GitLab merge request) with its review state. In terminals that support it, the pull request number is a link (Ctrl-click or Cmd-click).
- **Line 2, what is going on:** the limits and the context in short, the prompt cache, the board's review queue, and this session's cost, changed lines and time.
- **Gauge rows:** a limit (5-hour session, week, spend limit of a gateway) gets a row at 50 % or when it runs out before its reset at the current pace. The context gets one at 70 %. The row shows the reset time and whether the limit lasts until the reset.

### Colour and words

Colour means state only, as in the app: green is fine, yellow needs you soon, red needs you now. Every colour comes with a word or a number. Bars are green below 50 %, yellow from 50 to 80 % and red above 80 %. A forecast that a limit runs out is yellow, and red only when it runs out within 30 minutes or the limit is above 80 %. The forecast starts after a tenth of the window (30 minutes for the session limit), or earlier once 10 % are used.

- **Context:** the percentage is measured against the window up to auto-compact, as Claude Code reports it. The token count comes from the last request.
- **Prompt cache:** "warm" with the time left, "cools in …" in the last minute, "cold" after it expired. A request against a cold cache costs more.
- **Board:** the number stays neutral. "+3 new" in yellow means that more tickets wait for review than when the session started.

### Width

Claude Code passes the terminal width. When a line does not fit, the least important items are left out first: on line 2 time, changed lines, cost, cache; on line 1 session name, worktree, vim mode, pull request. Gauge rows drop the reset countdown and the rate first and keep the forecast.

## Board count

The script counts the tickets that a build moved to the review column (_Prüfspalte_), that is, tickets whose `stage` puts them there. It does not count tickets that are in the column only because of their status, such as `ready-for-human`. It reads the columns from `.minimap/workflow.json` and follows the rules of `columnOf` and `isReviewColumn` in `src/shared/workflow/board.ts`. If those rules change, change the script too. The count is cached for 60 seconds. In a folder without `.minimap/workflow.json`, the board item is not shown.

## Speed

Claude Code runs the script at every redraw and cancels a run that is still going when the next one starts. So it starts only one Python process and at most one `git` call (`git status --porcelain=v2 --branch` gives branch, upstream and changed files at once), cached for 5 seconds per session. On Windows every extra process costs a lot of time, so do not add shell calls or further `git` calls for new fields.

## Installation

Requirements: Python 3 and `git`.

1. Copy the script to `~/.claude/`:

   ```sh
   cp scripts/claude-statusline/statusline.py ~/.claude/
   ```

2. Add this key to `~/.claude/settings.json` and keep the existing keys.

   macOS and Linux:

   ```json
   "statusLine": { "type": "command", "command": "python3 -I ~/.claude/statusline.py", "refreshInterval": 60 }
   ```

   Windows, with the full path to your user folder:

   ```json
   "statusLine": { "type": "command", "command": "python -I C:/Users/<UserName>/.claude/statusline.py", "refreshInterval": 60 }
   ```

   On Windows, use `python`, not `python3`: `python3` is often only the Microsoft Store alias, which takes about a second longer to start.

   `refreshInterval` redraws the line every 60 seconds, so countdowns and forecasts stay current while no messages arrive. If you use vim mode, add `"hideVimModeIndicator": true`: the status line shows the mode itself.

3. Check the result without a session:

   ```sh
   python3 ~/.claude/statusline.py --demo   # Windows: python instead of python3
   ```

Running sessions pick up the status line at their next redraw. If one does not, restart it with `claude --continue`.

Or ask Claude Code: "Install the status line from `scripts/claude-statusline/` as described in its README, and test it with `--demo`."
