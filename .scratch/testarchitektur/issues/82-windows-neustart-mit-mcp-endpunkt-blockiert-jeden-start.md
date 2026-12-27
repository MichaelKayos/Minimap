---
stage: verify
---
# 82: Unter Windows blockiert der Neustart mit MCP-Endpunkt jeden weiteren Start der E2E

**What to build:** Unter Windows endet die App in `eigenschaften/mcp-endpunkt-endet-mit-der-app.e2e.mjs` beim Neustart nicht; der nächste Start beendet sich sofort mit Code 0, und jeder spätere Fall desselben Workers scheitert mit `electron.launch: Process failed to launch!`.

**Type:** bug

**Status:** needs-triage

## Was passiert

Unter Windows endet die App in `eigenschaften/mcp-endpunkt-endet-mit-der-app.e2e.mjs` beim Neustart nicht; der nächste Start beendet sich sofort mit Code 0, und jeder spätere Fall desselben Workers scheitert mit `electron.launch: Process failed to launch!`.

Nachtlauf vom 2026-12-19 (GitHub-Issue [#128](https://github.com/MichaelKayos/Minimap/issues/128)):

- [Lauf 50454544829](https://github.com/MichaelKayos/Minimap/actions/runs/50454544829), „Windows / Electron (1/3)“: `✓ 1 erstes-fenster`, dann `✘ 2 mcp-endpunkt-endet-mit-der-app` mit „Worker teardown timeout of 45000ms exceeded“, danach 30 Fälle mit `Process failed to launch!`; der Teil wurde abgebrochen. Teil 2/3 und 3/3 (ohne diesen Fall) laufen bis auf testarchitektur/85 grün.
- [Flake-Lauf 50462009922](https://github.com/MichaelKayos/Minimap/actions/runs/50462009922), „Flakes (windows)“, Gruppe fake: 117 gescheitert, 1 grün, in jedem der fünf Durchgänge.
- Linux und macOS sind nicht betroffen. Die Änderung `e34479121` (Start zuletzt mit gefundenem claude) war in beiden Läufen schon enthalten.

Das Call-Log jedes gescheiterten Starts: Debugger verbunden, WebSocket getrennt, `process did exit: exitCode=0`. Genau so endet ein zweiter Start in `src/main/app/compose.ts` (`requestSingleInstance()` scheitert → `shell.exit(0)`).

Verdacht: Mit „Mit der App starten“ hält etwas (der MCP-Endpunkt, ein Helferprozess) den Hauptprozess unter Windows beim Beenden am Leben. Die alte Instanz behält die Sperre auf das Profil, und jeder neue Start gibt auf. Mehr als 110 Folge-Issues (#129–#157, #166–#250) sind als Duplikat von #128 geschlossen.

## Was passieren sollte

Mit eingeschaltetem Endpunkt endet die App unter Windows wie ohne ihn: der Prozess ist weg, der Port frei, und der nächste Start bekommt die Sperre. Scheitert ein Fall trotzdem, reißt er die übrigen Fälle des Workers nicht mit.

## Schritte zum Nachstellen

1. Unter Windows `npm run build:e2e`.
2. `node tests/e2e/run.mjs --files=eigenschaften/erstes-fenster,eigenschaften/mcp-endpunkt-endet-mit-der-app,eigenschaften/mcp-extensions-ueber-http`.
3. Der zweite Fall scheitert beim zweiten `restartApp()`, der dritte mit `Process failed to launch!`.

## Abnahmekriterien

- [x] Ein Test zeigt unter Windows: Mit `mcpEndpointAutoStart: true` endet der Hauptprozess beim Beenden, und der nächste Start bekommt die Sperre auf das Profil; er scheitert vor der Änderung.
  - Prüfung: critical · E2E-Eigenschaft unter Windows · manual
- [x] Die Schritte zum Nachstellen zeigen den Fehler nicht mehr; der Windows-Teil der Gruppe fake läuft im Flake-Lauf in allen Durchgängen ohne `Process failed to launch!`.
  - Prüfung: critical · Link auf den grünen Lauf unter `## Comments` · manual
- [x] Keine neue Quarantäne, keine gelockerte Wartezeit.
  - Prüfung: standard · Diff von `tests/e2e` · manual

## Comments

- 2026-12-19: Teil 1, die Folgefehler: `shutdown()` in `tests/e2e/support/harness.mjs` beendete die App nach 15 s nur mit `process.kill()` und startete sofort neu. Jetzt beendet `killHard` unter Windows den ganzen Prozessbaum (`taskkill /T /F`) und wartet bis zu 10 s auf das Ende des Hauptprozesses, bevor neu gestartet wird. Noch offen ist die eigentliche Ursache: warum die App unter Windows mit eingeschaltetem Endpunkt nicht binnen 15 s endet. Lokal nicht nachgestellt; der Rechner hatte nur 1,4 GB frei, ein E2E-Lauf braucht etwa 4 GB. Nächster Schritt: Schritte zum Nachstellen unter Windows, mit Protokoll des Beendens (`quit-flow.ts`, `mcp-endpoint.stop`).
- 2026-12-19: Ursache gefunden und behoben (lokal unter Windows nachgestellt, mit rohen Listenern an Electrons `app` und einem Herzschlag im Hauptprozess):
  - Mit eingeschaltetem Endpunkt ist `mcp-endpoint.stop` der einzige Schritt beim Beenden, der wartet. `quit-flow.ts` hält darum `will-quit` an und ruft nach den Schritten `app.quit()` noch einmal, in der Kette, die das Schließen des HTTP-Servers erfüllt. Unter Windows überging Electron diesen Aufruf: kein `before-quit`, kein `will-quit`, kein `quit`, 0 Fenster, der Prozess blieb über 120 s stehen und hielt die Sperre aufs Profil. Darum endete jeder weitere Start mit Code 0 (4 von 4 Neustarts).
  - Gegenproben: Endpunkt aus, ein Schritt von 20 ms an derselben Stelle: 5 von 5 enden. Endpunkt an, `quit()` in einer neuen Aufgabe (`setTimeout(quit, 0)`): 4 von 4 Ereignisse kommen. Der Endpunkt selbst ist also nicht kaputt; es kommt auf den Aufrufkontext des letzten `app.quit()` an.
  - Behoben in `src/main/app/quit-flow.ts`: Das letzte `app.quit()` kommt per `setTimeout(quit, 0)`. Test `tests/unit/main/app/quit-flow.deferred.test.ts` (scheitert ohne die Änderung); `quit-flow.test.ts` wartet im Fall mit dem hängenden Schritt einen Timer länger.
  - Mit der Änderung enden 5 von 5 Neustarts mit Endpunkt von selbst (5 bis 38 s), vorher 0 von 4 binnen 120 s.
  - Noch offen, getrennt davon: Auf diesem Rechner (unter Last mehrerer Sessions) braucht das Ende des Prozesses nach `quit` unter Windows 3 bis 60 s, auch ohne Endpunkt; Playwright wartet zusätzlich auf den crashpad-handler. Damit reißt `mcp-endpunkt-endet-mit-der-app.e2e.mjs` lokal sein Zeitbudget von 45 s (zwei Neustarts mit je 15 s Grenze). In der CI unter Windows enden Neustarts anderer Fälle binnen 15 s; der Lauf von PR #264 zeigt, ob das hier auch reicht.
- 2026-12-20: Korrektur zum Kommentar vom 2026-12-19: Der Lauf von PR #264 zeigt nichts dazu, denn die Windows-E2E laufen im Pull Request nur mit dem Label `alle-systeme` (ADR 0023); AGENTS.md sagte anderes (korrigiert in testarchitektur/86).
  - Von Hand auf `main` (`5ff8708a3`, mit der Änderung), Electron E2E mit `systeme: alle`, [Lauf 50564005922](https://github.com/MichaelKayos/Minimap/actions/runs/50564005922): „Windows / Electron“ in allen drei Teilen grün, darin `mcp-endpunkt-endet-mit-der-app.e2e.mjs`. Vor der Änderung scheiterte der Fall lokal 4 von 4.
  - Die langsamen Enden lokal (5 bis 38 s) kamen von Last durch meine parallelen Läufe, nicht vom Produkt: Ohne Playwright endet die App nach dem Schließen in 0,3 bis 0,8 s mit Endpunkt und 2,7 s ohne (je 5 von 5), mit Playwright ohne Testlauf in 0,2 s, im Testlauf je Neustart in 0,2 s. Danach lief der Fall lokal 3 von 3 grün, ohne hartes Beenden.
  - `tests/e2e`: keine Quarantäne, keine gelockerte Frist; die Grenze von 15 s bleibt, danach beendet die Testumgebung den Prozessbaum hart.
  - Offen: das zweite Kriterium. Flake-Lauf mit drei Durchgängen gestartet ([Lauf 50567717335](https://github.com/MichaelKayos/Minimap/actions/runs/50567717335)).
- 2026-12-20: Flake-Lauf [50567717335](https://github.com/MichaelKayos/Minimap/actions/runs/50567717335) auf `main` (`5ff8708a3`), 3 Durchgänge: Windows in keinem Durchgang `Process failed to launch!` (Durchgang 1 und 3: 186 von 186; Durchgang 2: 185, gescheitert `backlog-ueberblicken` an `EPERM … lstat` des Wächters, testarchitektur/89). Linux ebenfalls ohne gescheiterten Start; dort scheiterte `mcp-endpunkt-endet-mit-der-app` einmal an „Fenster laden: ERR_FAILED“ (testarchitektur/81), nicht am Neustart. Alle Kriterien erfüllt, in die Prüfspalte.
- 2026-12-19, Windows, Gruppe fake, scheitert immer (5 von 5), [Lauf 50462009922, Versuch 1](https://github.com/MichaelKayos/Minimap/actions/runs/50462009922): Error: electron.launch: Process failed to launch! ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/128#issuecomment-7866736155))
- 2026-12-19, Linux, Gruppe fake, wackelt (1 von 5), [Lauf 50462009922, Versuch 1](https://github.com/MichaelKayos/Minimap/actions/runs/50462009922): Error: Unerwartete Fehler im Protokoll (testarchitektur/75). Behebe sie, oder erwarte einen gewollten Fehler mit expectMainError/expectRendererError aus tests/e2e/support/logged-errors.mjs: ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/128#issuecomment-7866736155))
- 2026-12-19, Ursache der Folgefehler #129–#157 und #166–#250 (als Duplikat geschlossen). Ticket: `testarchitektur/82`. Der zweite Start endet in `src/main/app/compose.ts` mit `shell.exit(0)`, weil die alte Instanz die Sperre aufs Profil noch hält. ([Kommentar im Issue](https://github.com/MichaelKayos/Minimap/issues/128#issuecomment-7869227226))
