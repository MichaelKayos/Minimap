---
stage: verify
---
# 88: Stufe `real` unter Windows: Der ConPTY-Fall scheitert an seinem eigenen, gewollten Fehler

**What to build:** `tests/e2e/real/start.e2e.mjs` › „Terminal zeigt mit dem ConPTY von Windows seine Ausgabe, und das Protokoll nennt das Fehlen (Feinschliff 21)“ blendet das mitgelieferte ConPTY absichtlich aus. Die App protokolliert das als Fehler, und die Fehlerprüfung (testarchitektur/75) ließ den Fall scheitern; der Fall danach („Rückfrage im Fenster statt einer Meldung des Systems“) scheiterte im neuen Worker mit „Target page, context or browser has been closed“.

**Type:** bug

**Status:** needs-triage

## Was passiert

- [Lauf 50564005922](https://github.com/MichaelKayos/Minimap/actions/runs/50564005922), „Windows / Weitere Electron-Stufen“: `Unerwartete Fehler im Protokoll (testarchitektur/75)` mit `[main] Mitgeliefertes ConPTY fehlt, Terminals laufen mit dem eingebauten: …\OpenConsole.exe`, danach `dialog.quit-question` nicht sichtbar. Nachts lief die Stufe zuletzt nicht, weil die Fake-Teile davor rot waren.

## Abnahmekriterien

- [x] Der Fall erwartet den gewollten Fehler (`expectMainError`), und beide Fälle laufen unter Windows grün.
  - Prüfung: standard · Stufe `real` lokal unter Windows · manual
- [x] Die Stufe `real` läuft in der CI unter Windows grün.
  - Prüfung: critical · Link auf den Lauf unter `## Comments` · manual

## Comments

- 2026-12-20: `expectMainError({ operation: 'Mitgeliefertes ConPTY fehlt' })` am Anfang des Falls. Lokal unter Windows `node tests/e2e/run.mjs --stage=real`: 32 von 32 grün, darin beide Fälle. Der zweite Fall war ein Folgefehler des ersten. Die CI zeigt es erst im nächsten Nachtlauf oder mit `systeme: alle`.
- 2026-12-20: [Lauf 50576973567](https://github.com/MichaelKayos/Minimap/actions/runs/50576973567) (von Hand, `systeme=alle`, Zweig von PR #265, `6b39ee284`): „Windows / Weitere Electron-Stufen“ grün, ebenso unter Linux und macOS. Alle Kriterien erfüllt, in die Prüfspalte.
