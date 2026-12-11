# Claude Code status line

A status line for Claude Code, for working on Minimap. It is personal setup, not part of the app, and it changes nothing in Claude Code's configuration unless you install it yourself.

```
Sonnet 5.5 effort high │ Minimap on feature/fundament (clean, ↑2 to push) │ worktree wave-3
PR #42 ✗ changes requested │ board 85 tickets to review │ cost $1.23 · time 45m · lines +120 −30
Session limit  █████░░░░░░░  42%  resets 17:40 (in 3h 00m) · ⚠ runs out in 2h 45m (21%/h)
Weekly limit   ███▋░░░░░░░░  30%  resets Sat 09:00 (in 3d) · ✓ lasts (8%/day)
Context        ████▎░░░░░░░  35%  70k of 200k tokens
```

- **Line 1:** model and effort level, project, branch with "clean" or the number of uncommitted files, commits to push or pull, and the worktree.
- **Line 2:** the pull request's review state, the board's review queue, and this session's cost, time and changed lines.
- **Lines 3–5:** the 5-hour session limit, the weekly limit and the context window. Each limit shows its reset time and whether it lasts until the reset at the current pace.

Colors are green below 50 %, yellow from 50 to 80 % and red above 80 %, and every status is also shown as a number or a word. Fields that Claude Code does not send are left out.

## Board count

`statusline-review.py` counts the tickets that a build moved to the review column (_Prüfspalte_), that is, tickets whose `stage` puts them there. It does not count tickets that are in the column only because of their status, such as `ready-for-human`. It reads the columns from `.minimap/workflow.json` and follows the rules of `columnOf` and `isReviewColumn` in `src/shared/workflow/board.ts`. If those rules change, change the script too. The count is cached for 60 seconds. In a folder without `.minimap/workflow.json`, the board item is not shown.

## Installation

Requirements: `bash`, `git`, `awk` and `python3` (on Windows also `python`, and Git Bash).

1. Copy both scripts to `~/.claude/`:

   ```sh
   cp scripts/claude-statusline/statusline.sh scripts/claude-statusline/statusline-review.py ~/.claude/
   chmod +x ~/.claude/statusline.sh ~/.claude/statusline-review.py
   ```

2. Add this key to `~/.claude/settings.json` and keep the existing keys:

   ```json
   "statusLine": { "type": "command", "command": "bash ~/.claude/statusline.sh" }
   ```

   On Windows, if `bash` is not on the PATH, give the full path to Git Bash's `bash.exe`.

Running sessions pick up the status line at their next redraw. If one does not, restart it with `claude --continue`.

Or ask Claude Code: "Install the status line from `scripts/claude-statusline/` as described in its README, and test it with sample input."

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
