## Agent skills

### Issue tracker

Issues live as local markdown files under `.scratch/<area>/`, grouped by product area, one folder each. See `docs/agents/issue-tracker.md`.

After implementing a ticket (also via `/implement`), tick the met acceptance criteria and move it to the review column instead of closing it, as described under "Closing implementation tickets" in that file. A review session or the user closes it after checking. Run `npm run check` before ticking criteria; a failed run goes under `## Comments` with its output (same section).

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
