# 22: E2E „zeigt das Terminal erst, wenn sein Bild steht“ findet die Start-Schritte nicht

**Früher:** `windows-terminal/11`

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
3. Der Fall bei `tests/e2e/minimap.e2e.mjs:2119` scheitert, 125 andere sind grün.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gesehen am 7. Dezember 2026 unter Windows 11 beim Lauf von `npm run screenshots` auf `feature/ai-workflow-board` (Stand `6e170d2`). Laut `workflow-board/09` scheitert derselbe Fall unter Linux auch auf `main` („Terminal-Bild“). Der Fall kam mit `sessions/28` (`ee6fa41`).
- Folge: `npm run screenshots` kopiert dann keine Bilder, siehe `technik/43`.
