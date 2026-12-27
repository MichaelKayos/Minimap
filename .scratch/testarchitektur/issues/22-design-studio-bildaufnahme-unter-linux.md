---
stage: backlog
---

# 22: Bildaufnahme der Design-Studio-Ansicht unter Linux (xvfb)

**Früher:** `testing/65`, davor `technik/234`

**What to build:** Ursache finden und beheben, warum zwei Fälle der Stufe `real` unter Linux in der CI (Ubuntu 24.04, `xvfb-run`) scheitern, unter Windows aber bestehen:

- `tests/e2e/real/browser-marking.e2e.mjs` „weist nach Neuladen und Herkunftswechsel die alte Generation ab …“: Nach `navigate` mit `reload` liefert `freeze` kein `documentEpoch` (Erwartet 2, erhalten `undefined`), das Einfrieren wird also abgelehnt; vermutlich läuft `capturePage` nach dem Neuladen in die Frist.
- `tests/e2e/real/browser-viewports.e2e.mjs` „verkleinert ein Preset breiter als die Fläche …“: Der magentafarbene Streifen der rechten Kante erscheint nicht im Bild des Fensters (erwartet etwa 2880 Pixel). Die Meldung nennt `-1`, weil `timeoutMsg` vor dem Warten gebildet wird; auch das beheben.

Erster Lauf: Pull Request MichaelKayos/Minimap#83, Job „Linux / Weitere Electron-Stufen“ (15.12.2026). Bis zur Behebung überspringen beide Fälle Linux (`test.skip`), macOS und Windows prüfen sie im nächtlichen Lauf (ADR 0023). Zuerst klären: Umgebung (xvfb ohne GPU, Farbtiefe, Skalierung) oder ein Fehler der App unter Linux.

**Type:** bug

**Status:** needs-triage

## Abnahmekriterien

- [ ] Die Ursache ist benannt: Umgebung des Tests oder Verhalten der App unter Linux.
- [ ] Beide Fälle laufen unter Linux ohne `test.skip`, oder das Ticket begründet, warum sie dort nicht laufen können.

## Comments
