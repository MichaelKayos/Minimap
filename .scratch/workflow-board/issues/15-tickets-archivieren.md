# 15: Tickets archivieren

**Früher:** `ai-workflow/15`

**What to build:** Jedes Ticket lässt sich aus den Ticket-Details archivieren und wiederherstellen. Die Datei bleibt, wo sie ist, und bekommt den Status `archived`; der vorherige Status steht im Frontmatter (`archived_from`), damit Wiederherstellen ihn zurückbringt. Das Board blendet archivierte Tickets aus, ein Schalter zeigt sie. Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 06, 08

**Status:** resolved

## Abnahmekriterien

- [x] „Archivieren“ setzt `**Status:** archived` (oder `status: archived` im Frontmatter) und merkt den bisherigen Status in `archived_from`. Nummer, Pfad, Referenzen und Sessions bleiben.
- [x] Ein offenes Ticket lässt sich erst nach einer Rückfrage archivieren; ein geschlossenes oder `wontfix`-Ticket ohne.
- [x] Das Board zeigt archivierte Tickets weder in Spalten noch in den Zählern für offen, blockiert und geschlossen. „Archiv zeigen“ blendet sie in einer eigenen Spalte ein; die Feature-Übersicht zählt sie nicht als offen.
- [x] Ein archiviertes Ticket lässt sich nicht verschieben, schließen oder mit einer Session starten. „Wiederherstellen“ setzt den gemerkten Status (sonst `needs-triage`) und entfernt `archived_from`.
- [x] Ein archiviertes Ticket, das vorher `resolved` war, blockiert nichts; ein archiviertes offenes Ticket blockiert weiter.
- [x] `archived` steht in docs/agents/triage-labels.md.

## Comments

- Gewünscht war: Status statt Verschieben in `issues/archive/`, und jedes Ticket darf archiviert werden. So bleiben Nummern, `Blocked by` und Session-Verknüpfungen gültig.
- `archived_from` hält die ganze bisherige Statuszeile, auch einen Kommentar dahinter (`ready-for-agent — mit Kommentar`); Wiederherstellen schreibt sie unverändert zurück. Ein Ticket ohne Frontmatter bekommt dafür eines, das beim Wiederherstellen wieder entfällt.
- Ist nichts mehr archiviert, verschwinden Schalter und Spalte zusammen; vorher blieb eine leere Spalte ohne Schalter stehen.
- Archivierte Tickets sind in den Details nur lesbar, wie geschlossene. Die Spalte „Archiv“ ist keine Spalte der Einstellungen: Hineinziehen geht nicht.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake`. Nicht unter Windows und macOS geprüft (siehe 09).
