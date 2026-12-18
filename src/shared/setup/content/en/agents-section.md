<!-- minimap:start -->
## Agent skills

### Issue tracker

Tickets live as local markdown files under `{{tickets}}/`, grouped by feature, one folder each. See `docs/agents/issue-tracker.md`.

After implementing a ticket (also via `/implement`), tick the met acceptance criteria and move it to the review column instead of closing it, as described under "Closing implementation tickets" in that file. A review session gives a verdict. Only the user closes the ticket.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
<!-- minimap:end -->
