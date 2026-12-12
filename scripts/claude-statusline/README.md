# Claude Code status line

A status line for Claude Code, for working on Minimap. It is personal setup, not part of the app, and it changes nothing in Claude Code's configuration unless you install it yourself.

```
Opus 5.5 │ effort high │ branch feature/fundament (1 uncommitted, ↑2 to push) │ worktree wave-3
PR #42 ✗ changes requested │ cache warm 4m left │ board 78 to review +3 new │ $1.23 · +120 −30 · 45m
Session limit  ███████▋░░░░  64%  resets 17:40 (in 3h 00m) · ⚠ runs out in 1h 07m (32%/h)
Weekly limit   ███▋░░░░░░░░  30%  resets Sat 09:00 (in 3d) · ✓ lasts (8%/day)
Context        ██████████▍░  86%  125k tokens · auto-compact at 100% · nearly full – try /compact
```

- **Line 1, where you are:** model, effort level, the branch with "clean" or the number of uncommitted files and commits to push or pull, and the worktree.
- **Line 2, what is going on:** the pull request (or GitLab merge request) with its review state, the prompt cache, the board's review queue, and this session's cost, changed lines and time. In terminals that support it, the pull request number is a link (Ctrl-click or Cmd-click).
- **Gauge rows:** the 5-hour session limit, the weekly limit, the spend limit of a gateway if there is one, and the context window. Each limit shows its reset time, its burn rate and whether it lasts until the reset at that rate.

### Colours

Bars and their percentages are green below 50 %, yellow from 50 to 80 % and red above 80 %. A forecast that a limit runs out is red, one that lasts is green. Line 1 marks the model in cyan, uncommitted files in yellow, commits to push in cyan, commits to pull and the worktree in magenta. Every colour comes with a word or a number. The burn rate and forecast start after the first thirtieth of the window (10 minutes for the session limit).

- **Context:** the percentage is measured against the window up to auto-compact, as Claude Code reports it. The token count comes from the last request.
- **Prompt cache:** "warm" with the time left, "cools in …" in the last minute, "cold" after it expired. A request against a cold cache costs more.
- **Board:** "+3 new" means that more tickets wait for review than when the session started.

### Width

Claude Code passes the terminal width. When a line does not fit, the least important items are left out first: on line 2 time, changed lines, cost, cache, then board and pull request. Line 1 keeps all its items and shortens a long branch name. Gauge rows drop the reset countdown first, then the reset time, and keep the forecast with its burn rate as long as possible.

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

## Codex CLI

`codex-statusline.py` brings the same layout to the Codex terminal footer. It uses
the current thread's model, reasoning level, rate limits, context and cost when
Codex reports them. Git supplies the branch, worktree and working-tree status.
Both status lines use the same Minimap board counter. If `gh` is installed and
authenticated, Codex also shows the pull request and its review state. Codex
reports neither session duration nor session lines changed in the footer snapshot.
When the terminal footer fits only one row, it shows the model, review count
and usage percentages first. Git, pull request and gauge details use the
additional rows Codex provides.

Use Python 3 and Codex CLI 0.175.0 or later. Register the provider from the Minimap
checkout and keep both Python files together. In PowerShell, run:

```powershell
codex mcp add minimap-statusline -- python -u (Resolve-Path scripts/claude-statusline/codex-statusline.py)
codex features enable tui_extensions_statusline
```

In Bash, run:

```sh
codex mcp add minimap-statusline -- python3 -u "$PWD/scripts/claude-statusline/codex-statusline.py"
codex features enable tui_extensions_statusline
```

Restart the CLI, open `/statusline`, and choose **Choose a status line provider**
then **Minimap statusline**. This saves your choice for future CLI sessions.
