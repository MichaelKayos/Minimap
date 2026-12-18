# 62: E2E „zeigt das Terminal erst, wenn sein Bild steht“ findet die Start-Schritte nicht

**Früher:** `terminal/22`, davor `windows-terminal/11`

**What to build:** Der E2E-Fall „zeigt das Terminal erst, wenn sein Bild steht, und gibt vorher Getipptes weiter“ scheitert unter Windows mit „Can't call elementClick on element with selector `.start-steps .steps` because element wasn't found“; danach bricht der Lauf der Stufe `fake` ab.

**Type:** bug

**Status:** needs-triage

## Was passiert

Der E2E-Fall „zeigt das Terminal erst, wenn sein Bild steht, und gibt vorher Getipptes weiter“ scheitert unter Windows mit „Can't call elementClick on element with selector `.start-steps .steps` because element wasn't found“; danach bricht der Lauf der Stufe `fake` ab.

## Was passieren sollte

Der Fall läuft auf allen drei Systemen grün, oder er wartet auf die Start-Schritte, wenn sie dort später oder gar nicht erscheinen (etwa weil das Bild schon steht).

## Schritte zum Nachstellen

1. `npm run build:e2e`
2. `node tests/e2e/run.mjs --stage=fake` unter Windows 11, oder `npm run screenshots`.
3. Der Fall scheiterte damals in `tests/e2e/minimap.e2e.mjs:2119`, 125 andere waren grün. Heute liegt er unter [`tests/e2e/fake/07-terminal-anhaengen.e2e.mjs`](../../../tests/e2e/fake/07-terminal-anhaengen.e2e.mjs).

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gesehen am 7. Dezember 2026 unter Windows 11 beim Lauf von `npm run screenshots` auf `feature/ai-workflow-board` (Stand `6e170d2`). Laut `workflow-board/09` scheitert derselbe Fall unter Linux auch auf `main` („Terminal-Bild“). Der Fall kam mit `sessions/28` (`ee6fa41`).
- Folge: `npm run screenshots` kopiert dann keine Bilder, siehe `testarchitektur/14`.
- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): Der Fall verwendet jetzt Playwright. Er prüft „Claude Code wird geladen …“ und das wartende Terminal vor dem Klick auf die Start-Schritte. Ob die Schritte bei der ursprünglichen Windows-Abfolge mit Aufnahmen sichtbar bleiben, braucht einen Lauf mit der heutigen Oberfläche.
