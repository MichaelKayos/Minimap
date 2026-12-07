# 05: Feature-Ordner mit Spezifikation anlegen

**Früher:** `ai-workflow/05`

**What to build:** **Neues Feature** fragt Name, Ordnername und eine optionale Beschreibung ab. Daraus entstehen im eingestellten Basisordner ein Feature-Ordner, eine `spec.md` und `issues/`. Siehe [Tracker-Regeln](../../../docs/agents/issue-tracker.md).

**Blocked by:** 02, 03, 04

**Status:** resolved

## Abnahmekriterien

- [x] Der vorgeschlagene Ordnername ist editierbar. Der Dialog zeigt den resultierenden Pfad.
- [x] `spec.md` enthält Name und Beschreibung. Nach dem Anlegen öffnet das neue Board und das Feature ist beim Wiederöffnen weiterhin sichtbar.
- [x] Namenskollisionen, ungültige Pfade und Schreibfehler lassen vorhandene Inhalte unverändert. Ein möglicher Teilzustand ist sichtbar und lässt sich sicher beheben.

## Comments

- Ein Name, der schon vergeben ist, wird ohne Rücksicht auf Groß- und Kleinschreibung erkannt, und vorhandene Inhalte bleiben stehen (E2E und Unit-Test). Scheitert das Schreiben mittendrin, nennt der Dialog, was schon angelegt ist. **Ergänzen** legt dann nur an, was fehlt.
- Ein Schreibfehler beim Anlegen eines Features ist nur über den Ergänzen-Weg im Unit-Test geprüft, nicht als echter Fehler in der E2E.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (`src/shared/workflow/*.test.ts`, `src/main/workflow/workflow.test.ts`) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
