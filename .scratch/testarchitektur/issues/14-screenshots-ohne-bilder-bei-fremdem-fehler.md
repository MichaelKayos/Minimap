# 14: `npm run screenshots` kopiert keine Bilder, wenn ein fremder Fall scheitert

**Früher:** `testing/09`, davor `technik/43`, davor `nachlauf/05`

**What to build:** `npm run screenshots` läuft die ganze Stufe `fake` der E2E; scheitert dabei ein Fall, der mit den Bildern nichts zu tun hat, endet der Lauf mit Fehler und kopiert keines der Bilder nach `docs/screenshots`.

**Type:** bug

**Status:** needs-triage

## Was passiert

`npm run screenshots` läuft die ganze Stufe `fake` der E2E; scheitert dabei ein Fall, der mit den Bildern nichts zu tun hat, endet der Lauf mit Fehler und kopiert keines der Bilder nach `docs/screenshots`.

## Was passieren sollte

Die README-Bilder lassen sich erneuern, auch wenn ein anderer Fall gerade rot ist: Der Lauf nimmt nur die Fälle, die Bilder aufnehmen, oder kopiert alle aufgenommenen Bilder und nennt die fehlenden. Der Lauf meldet trotzdem, dass ein Fall scheiterte.

## Schritte zum Nachstellen

1. Unter Windows 11 `npm run screenshots` (dort scheitert derzeit `testarchitektur/62`).
2. Nach rund 18 Minuten: 125 grüne Fälle, 1 roter, Exit-Code 1, `docs/screenshots` unverändert.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gesehen am 7. Dezember 2026 auf `feature/ai-workflow-board` (Stand `6e170d2`). Die beiden Bilder des Workflow-Boards wurden danach mit `capture()` aus einem Einzellauf des Blocks `Workflow-Board` übernommen (`7a221a2`). Das Kopieren steht in `copyScreenshots` in `tests/e2e/run.mjs`; es prüft vorher, dass alle sechs Bilder da sind.
