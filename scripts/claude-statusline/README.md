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

The script counts the tickets that a build moved to the review column (_Prüfspalte_), that is, tickets whose `stage` puts them there. It does not count tickets that are in the column only because of their status, such as `ready-for-human`. It reads the columns from `.minimap/workflow.json` and follows the rules of `columnOf` and `isReviewColumn` in `src/shared/workflow/board.ts`. If those rules change, change the script too. The count is cached for 60 seconds. In a folder without `.minimap/workflow.json`, the board item is not shown.

## Speed

Claude Code runs the script at every redraw, so it starts only one Python process and one `git` call (`git status --porcelain=v2 --branch` gives branch, upstream and changed files at once). On Windows every extra process costs a lot of time, so do not add shell calls or further `git` calls for new fields.

## Installation

Requirements: Python 3 and `git`.

1. Copy the script to `~/.claude/`:

   ```sh
   cp scripts/claude-statusline/statusline.py ~/.claude/
   ```

2. Add this key to `~/.claude/settings.json` and keep the existing keys.

   macOS and Linux:

   ```json
   "statusLine": { "type": "command", "command": "python3 -I ~/.claude/statusline.py" }
   ```

   Windows, with the full path to your user folder:

   ```json
   "statusLine": { "type": "command", "command": "python -I C:/Users/<UserName>/.claude/statusline.py" }
   ```

   On Windows, use `python`, not `python3`: `python3` is often only the Microsoft Store alias, which takes about a second longer to start.

Running sessions pick up the status line at their next redraw. If one does not, restart it with `claude --continue`.

Or ask Claude Code: "Install the status line from `scripts/claude-statusline/` as described in its README, and test it with sample input."
