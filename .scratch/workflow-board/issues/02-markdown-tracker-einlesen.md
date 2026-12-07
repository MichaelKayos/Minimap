# 02: Bestehende Features und Markdown-Tickets einlesen

**Früher:** `ai-workflow/02`

**What to build:** Ein Leser liefert für die geöffnete Umgebung die Features und Karten aus dem Basisordner. Die Regeln stehen in der [Spezifikation](../specs/ai-workflow.md) und im [lokalen Tracker](../../../docs/agents/issue-tracker.md). Für den ersten Einstieg gilt `.scratch/`.

**Status:** resolved

## Abnahmekriterien

- [x] Features mit `spec.md`, `map.md` oder `issues/` und nummerierte Markdown-Tickets erscheinen mit stabilen relativen Pfaden.
- [x] Bestehende Tickets ohne Frontmatter zeigen Titel, Auftrag, Typ, Status, Abhängigkeiten und Abnahmekriterien. Statuskommentare und abhängige Nummernbereiche aus dem Repo sind geprüft.
- [x] Frontmatter ergänzt die bestehenden Felder. Ein fehlender oder unbekannter Status wird an die Auffangspalte weitergegeben. Unlesbare Dateien melden ihren Pfad, während lesbare Karten weiter erscheinen.
- [x] Hinzufügen, Ändern und Entfernen von Dateien wird in der offenen Umgebung neu eingelesen. Pfade außerhalb der Umgebung werden abgewiesen.

## Comments

- Leser in `src/shared/workflow/markdown.ts` und `src/main/workflow/read.ts`. Ein Unit-Test liest alle Tracker-Dateien dieses Repos ohne Fehler, darunter Bereiche wie „01 bis 22“, Links und Kommentare in Klammern bei `Blocked by`.
- Der Wächter (`src/main/workflow/watch.ts`) beobachtet den Basisordner bis `<feature>/issues/<datei>` (Tiefe 2) und bündelt Änderungen 120 ms lang. Ein Lesevorgang, den eine neuere Änderung überholt hat, wird verworfen. Fehlt der Basisordner, prüft die App alle 2 s erneut.
- Pfade außerhalb der Umgebung werden auch über symbolische Verweise abgewiesen (`realpath`).
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (`src/shared/workflow/*.test.ts`, `src/main/workflow/workflow.test.ts`) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
