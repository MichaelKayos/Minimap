# 20: Tracker-Dateien im Format des Boards

**Früher:** `ai-workflow/20`

**What to build:** Alle Features und Tickets unter `.scratch/` haben das Format, das das Board liest, und `docs/agents/issue-tracker.md` beschreibt es, damit neue Dateien gleich richtig entstehen. Siehe [Spezifikation](../specs/ai-workflow.md).

**Type:** task

**Blocked by:** 18

**Status:** resolved

## Abnahmekriterien

- [x] Jedes Feature hat ein `spec.md` mit `title` und `description` im Frontmatter; `title` gleicht der ersten `# `-Überschrift. Fehlende `spec.md` (architektur, git-branch, herkunft, markdown-breite) sind angelegt.
- [x] Jedes Ticket hat eine Beschreibung für die Karte: `**What to build:**` oder, bei Wegfindungs-Tickets ohne die Zeile, `description` im Frontmatter (session-app 01–17).
- [x] Bestehende Tracker-Zeilen bleiben, wie sie sind; nichts wird doppelt ins Frontmatter geschrieben.
- [x] `docs/agents/issue-tracker.md` beschreibt die Dateiformate (Feature-`spec.md`, Ticket, Felder, die das Board verwaltet) und verweist beim Anlegen neuer Features und Tickets darauf.

## Comments

- Geprüft mit einem Prüfskript über alle 149 Tickets und 11 Features (Status, Typ, Blocker, Beschreibung, Frontmatter) sowie Typecheck, Lint und Unit-Tests. Die Beschreibungen sind neu formuliert und nicht einzeln mit den Autoren abgestimmt.
