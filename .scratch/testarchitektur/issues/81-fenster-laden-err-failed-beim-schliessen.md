---
stage: verify
---
# 81: „Fenster laden: ERR_FAILED“ lässt den nächsten E2E-Fall scheitern

**What to build:** Ein Fenster, das während des Ladens schließt, protokolliert `Fenster laden: ERR_FAILED (-2) loading 'app://minimap/index.html'` als Fehler; die Prüfung unerwarteter Fehler (testarchitektur/75) lässt dann einen unbeteiligten Fall scheitern, der allein grün läuft.

**Type:** bug

**Status:** needs-triage

## Was passiert

Ein Fenster, das während des Ladens schließt, protokolliert `Fenster laden: ERR_FAILED (-2) loading 'app://minimap/index.html'` als Fehler; die Prüfung unerwarteter Fehler (testarchitektur/75) lässt dann einen unbeteiligten Fall scheitern, der allein grün läuft.

Zweimal in den CI-Läufen von PR #117 (nur CSS und Chat-Komponenten geändert):

- [Lauf 50386901740](https://github.com/MichaelKayos/Minimap/actions/runs/50386901740), „E2E (Linux) / Electron (3/3)“: `✘ 56 jobs/16-minimap-einstellen/leiste-anpassen.e2e.mjs:21:5 › … Die Leiste anpassen › Gezogene Reihenfolge und ausgeblendeter Bereich gelten nach dem Neustart`, Fehler `[main] Fenster laden: ERR_FAILED (-2) loading 'app://minimap/index.html' – vor dem Fall`. Der Fall davor ist `knopf-schliessen-beendet.e2e.mjs`, der genau diesen Fehler für sich erlaubt (`allowMainError({ operation: 'Fenster laden', message: 'ERR_FAILED', reason: 'Schließen während des Ladens' })`).
- [Lauf 50431825488](https://github.com/MichaelKayos/Minimap/actions/runs/50431825488) (erster Versuch), „E2E (Linux) / Electron (1/3)“: `✘ 2 eigenschaften/mcp-endpunkt-endet-mit-der-app.e2e.mjs:16:3`, derselbe Fehler um 02:32:13, kurz nach `✓ 1 eigenschaften/erstes-fenster.e2e.mjs`. Einzeln mit Trace grün, der Lauf meldet „Wackelt (einzeln grün, ohne Trace)“. Die Wiederholung des Jobs war grün.

Verdacht: `loaded.catch((error) => log.error('Fenster laden', error))` in `src/main/adapters/electron/windows.ts` meldet jedes Scheitern von `loadURL`, auch das, das nur aus dem Schließen des Fensters kommt. Das Protokoll kommt zeitlich verzögert an und landet im nächsten Fall.

## Was passieren sollte

Schließt ein Fenster während des Ladens, ist das kein Fehler im Protokoll (oder höchstens eine Info). Ein echtes Scheitern beim Laden eines offenen Fensters bleibt ein Fehler. Kein Fall scheitert an einem Fehler eines anderen Falls.

## Abnahmekriterien

- [x] Ein Test zeigt: Schließt das Fenster vor dem Ende von `loadURL`, steht kein `Fenster laden` als Fehler im Protokoll; scheitert das Laden bei offenem Fenster, steht er weiter da.
  - Prüfung: standard · Unit-Test am Adapter der Fenster · manual
- [x] Die Ausnahme `allowMainError({ operation: 'Fenster laden', … })` in `knopf-schliessen-beendet.e2e.mjs` ist entfernt, und Job 16 läuft in der Reihenfolge des CI-Teils zweimal hintereinander grün.
  - Prüfung: critical · Ausgabe beider Läufe unter `## Comments` · manual
- [x] Keine neue Quarantäne, keine gelockerte Wartezeit, keine neue Ausnahme in der Fehlerprüfung.
  - Prüfung: standard · Diff von `tests/e2e` · manual

## Comments

- 2026-12-19: Wieder im Nachtlauf, GitHub-Issue [#158](https://github.com/MichaelKayos/Minimap/issues/158): [Lauf 50454544829](https://github.com/MichaelKayos/Minimap/actions/runs/50454544829), „Linux / Electron (3/3)“, `✘ jobs/09-agenten-koordinieren/sessionen-befragen.e2e.mjs:134:3 › … Der Widerruf nach dem Limit lässt die laufende Migration und beide Entwürfe unangetastet` mit `[main] Fenster laden: ERR_FAILED (-2) loading 'app://minimap/index.html'`. Der Teil „Linux / Electron (2/3)“ wurde deswegen abgebrochen (Issue #160 als Duplikat geschlossen).
- 2026-12-20: Umgesetzt (lokal, noch ohne CI):
  - `src/main/adapters/electron/window-load.ts`: `watchLoad` merkt sich das Ereignis `close`; lehnt `loadURL` danach oder bei zerstörtem Fenster ab, steht nur `info` „Fenster laden abgebrochen“ im Protokoll, sonst wie bisher der Fehler „Fenster laden“. `windows.ts` nutzt es. Test `tests/unit/main/adapters/electron/window-load.test.ts` (4 Fälle; vorher fehlte das Modul).
  - `allowMainError({ operation: 'Fenster laden', … })` aus `knopf-schliessen-beendet.e2e.mjs` entfernt. Job 16 lokal unter Windows zweimal hintereinander grün (je 11 von 11, keine Zeile „Fenster laden“); nur der Ordner des Jobs, nicht die ganze Reihenfolge eines CI-Teils. Darum bleibt das zweite Kriterium offen, bis die CI es zeigt.
  - Anlass: Im Flake-Lauf [50567717335](https://github.com/MichaelKayos/Minimap/actions/runs/50567717335) unter Linux scheiterten beide Fälle (`mcp-endpunkt-endet-mit-der-app`, `sessionen-befragen`) an diesem Fehler.
- 2026-12-20: Beim Zusammenführen mit `main` (PR #265) kam dieselbe Behebung von `main` (`loadPage` in `window-load.ts`, Commits 8bb628861, b272c3d14, 1730a63ba); sie gilt, die eigene (`watchLoad`) ist verworfen. Die Ausnahme in Job 16 bleibt entfernt.
- 2026-12-20: [Flake-Lauf 50576977092](https://github.com/MichaelKayos/Minimap/actions/runs/50576977092) (Zweig von PR #265, `6b39ee284`, je drei Durchgänge): unter Linux `leiste-anpassen` und `knopf-schliessen-beendet` sechsmal grün, unter Windows ebenso; die Ausnahme steht nicht mehr in `tests/e2e/jobs`. Alle Kriterien erfüllt, in die Prüfspalte.
- 2026-12-19, Windows, Gruppe fake, scheitert immer (5 von 5), [Lauf 50462009922, Versuch 1](https://github.com/MichaelKayos/Minimap/actions/runs/50462009922): Error: electron.launch: Process failed to launch! ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/158#issuecomment-7866753840))
- 2026-12-19, Gehört zum Ticket `testarchitektur/81` („Fenster laden: ERR_FAILED“ lässt den nächsten Fall scheitern). ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/158#issuecomment-7869234348))
