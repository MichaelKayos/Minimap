# 92: Nachtlauf rot: start.e2e.mjs › Rückfrage im Fenster statt einer Meldung des Systems, und Abbrechen lässt die App offen (app-rahmen/27)

**What to build:** Im Nachtlauf (Electron E2E, Windows) scheitert real/start.e2e.mjs › Nichts verlieren › Minimap mit laufender Session beenden › Rückfrage im Fenster statt einer Meldung des Systems, und Abbrechen lässt die App offen (app-rahmen/27): Error: expect(locator).toBeVisible() failed

**Type:** bug

**Status:** needs-triage

## Was passiert

Im Nachtlauf (Electron E2E, Windows) scheitert real/start.e2e.mjs › Nichts verlieren › Minimap mit laufender Session beenden › Rückfrage im Fenster statt einer Meldung des Systems, und Abbrechen lässt die App offen (app-rahmen/27): Error: expect(locator).toBeVisible() failed

## Abnahmekriterien

- [ ] Die Ursache ist benannt (Test, Treiber oder App) und unter `## Comments` beschrieben.
- [ ] Ein Test stellt den Fehler nach und besteht nach der Behebung.
- [ ] Der nächste Nachtlauf ist für diesen Fall grün.

## Comments

- 2026-12-20: aus dem GitHub-Issue [#270](https://github.com/MichaelKayos/Minimap/issues/270) übernommen (`npm run nachtlauf:tickets`).
- 2026-12-20, Windows, Stufe real, [Lauf 50592023992, Versuch 1](https://github.com/MichaelKayos/Minimap/actions/runs/50592023992): Error: expect(locator).toBeVisible() failed
