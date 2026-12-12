---
stage: verify
---

# 57: Neue Session im Epic aus dem Kontextmenü

**What to build:** Im Menü einer Epic-Karte der Feature-Übersicht (Rechtsklick, ⋯-Knopf, Umschalt+F10) steht „Neue Session in diesem Epic“. Es startet gleich eine Session, deren erste Nachricht das Epic und seine Features nennt, wie „Neue Session in diesem Feature“ am Feature.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Das Menü der Epic-Karte bietet „Neue Session in diesem Epic“ (en: „New session in this epic“) direkt nach „Öffnen“, auch für ein nicht eingetragenes Epic.
- [x] Fehlt Claude Code oder ist das Board nicht eingerichtet, steht der Eintrag gesperrt da, mit dem Grund wie am Feature.
- [x] Die Session startet ohne Dialog mit den gemerkten Optionen im Ordner der Umgebung und heißt wie das Epic (ein nicht eingetragenes Epic: wie seine ID).
- [x] Der Prompt kommt aus einer Vorlage des neuen Einstiegs `epic-session` („Session im Epic“); die eingebaute Vorlage „Neue Session“ (`neue-session-epic`) nennt Titel, Beschreibung, die nicht eingestellten Features mit ihrer Spezifikation und die Zeile `epic:`. Platzhalter: `{{name}}`, `{{epic}}`, `{{beschreibung}}`/`{{description}}`, `{{features}}`.
- [x] Die Session hängt an keinem Ticket und keinem Feature (Entscheidung 14 in `../spec.md`: Der Sessions-Reiter kennt keine Epics).
- [x] Scheitert der Start, sagt es ein Hinweis.

## Comments

- Wunsch des Nutzers (10. Dezember 2026): „When right-clicking an epic in the feature-backlog, I also want to be able to start a new session with the epic in its context.“
- Umsetzung: `epic-start-session` in `epicMenuCommands` (`src/shared/commands.ts`), `startEpicSession` in `src/renderer/src/stores/workflow-board.ts`, `epicSessionPrompt` und Art `epic` in `src/shared/workflow/prompt.ts`, Einstieg `epic-session` in `src/shared/workflow/templates.ts`, Vorlage `neue-session-epic` in `src/shared/workflow/builtin-templates.ts`. Einstiegslisten in `docs/agents/issue-tracker.md`, `src/shared/setup/content/*/issue-tracker.md` und `.scratch/session-templates/spec.md` ergänzt.
- Wer die Vorlagen schon als Dateien angelegt hat, bekommt für `epic-session` die eingebaute Vorlage, solange keine Datei den Einstieg anbietet (`templatesFor`).
- Kein Alt-Klick und keine Vorlagenwahl im Menü, wie bei „Neue Session in diesem Feature“.
- Geprüft unter Windows (10. Dezember 2026): Format, Typecheck, Lint und `npm test` liefen in einem Durchgang; dabei scheiterten neben zwei echten Fehlern (Zeilenzahl im Reiter „Vorlagen“, fester Text in `prompt.ts`, beide behoben) nur Tests an der 5-s-Grenze unter Last. Danach einzeln grün: `tests/lint`, `tests/unit/shared`, `tests/unit/main/workflow`, `tests/unit/main/setup`, `tests/unit/renderer/src/stores`, `tests/unit/renderer/src/components/workflow`, `MainPages.test.ts` (2252 Tests). `npm ls` scheitert im Worktree an der Junction auf `node_modules` (alles „extraneous“), nicht an dieser Änderung. Build und Budget liefen im ersten Durchgang nicht mehr. `npm run quality:change -- --base feature/new-areas-codebase-quality-session-templates`: keine neuen Befunde. Nicht von Hand im Fenster angesehen.
