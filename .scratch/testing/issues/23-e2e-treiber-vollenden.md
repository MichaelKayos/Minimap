# 23: E2E-Treiber vollenden: kein `cdp`, keine Electron-Griffe im Geschirr, `host` mit Typen

**Früher:** `technik/106`

**What to build:** Nach `15` rufen die Spezifikationen kein `main(…)` mehr auf, aber 23-mal `cdp(…)` direkt, und das Geschirr greift weiter in Electron (`dialog`, `clipboard`). Der Treiber bekommt die fehlenden Befehle und eine getippte Beschreibung: Das ist die Schnittstelle, die ein Treiber für Tauri erfüllen muss.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- `cdp` hinter `host.viewport.set/clear` und `host.media.emulate` (Playwright `setViewportSize`, `emulateMedia`); alle 23 Aufrufe in `tests/e2e/minimap.e2e.mjs` umstellen.
- `tests/lint/e2e-treiber.test.ts:18`: auch `cdp(` und Namespace-Importe des Geschirrs verbieten; `electronApp` nicht mehr exportieren (`support/harness.mjs:98`).
- Rest von `architecture/47`: `support/harness.mjs:69,527-529` ersetzt `electron.dialog.showMessageBox`, `driver.mjs:197-199` nutzt `electron.clipboard`. Über die Host-Ports des E2E-Einstiegs (`tests/fakes/`) führen.
- `host` in einer `.d.ts` beschreiben und die `.mjs`-Dateien unter `tests/e2e/` mit `checkJs` prüfen.

## Abnahmekriterien

- [x] Keine Spezifikation ruft `cdp(` auf; der Lint-Test hält das.
- [x] Das Geschirr importiert `dialog` und `clipboard` nicht mehr aus `electron`.
- [x] `npm run typecheck` prüft `tests/e2e/**/*.mjs` gegen `host.d.ts`.
- [x] `npm run test:e2e` ist grün (alle Stufen, unter Linux).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
- 2026-12-09, umgesetzt (Linux). Abweichungen vom Entwurf:
  - `host.viewport.set/clear` laufen im Treiber weiter über CDP (`Emulation.setDeviceMetricsOverride` / `clear…`), nicht über `setViewportSize`: Playwright kann eine gesetzte Größe nicht mehr aufheben, und ein Nebeneinander mit rohem CDP würde Playwrights gemerkten Stand verfälschen (gleiche Größe zweimal gesetzt wird übersprungen). Die Fälle sehen kein `cdp` mehr; ein anderes Backend ersetzt nur diese zwei Funktionen. `host.media.emulate({ reducedMotion })` nutzt Playwrights `emulateMedia`. `cdp` bleibt im Geschirr exportiert, weil Treiber (Viewport) und `typeForeign` es brauchen; der Lint-Test verbietet es den Fällen.
  - `electronApp` ist nicht mehr exportiert; der Treiber greift über `evaluateMain`, `nextWindow` und `windowIdOf` aus dem Geschirr zu. Der Lint-Test verbietet diese Namen, `cdp(` und `import * as … from harness` in den Fällen.
  - Geschirr: Die Abfrage beim Beenden und das Sammeln der gesehenen Texte gehen über den Port `__minimapHost.dialog.message` statt über `electron.dialog.showMessageBox(Sync)`. Treiber: `host.clipboard.read/write/clear` über `__minimapHost.clipboard`; `clear` schreibt einen leeren Text (der Port hat kein `clear`). `clear` wird nur im Windows-Fall „tasten09“ benutzt (Bild/Dateiliste in der Zwischenablage): Dass ein leerer Text dort Bild und Dateiliste ersetzt, ist unter Windows nicht geprüft.
  - Typprüfung: `tests/e2e/tsconfig.e2e.json` (`checkJs`, nicht `strict`, ohne DOM-Bibliothek; Seitennamen wie `document` in `support/page-globals.d.ts` als lose Typen), eingehängt in `npm run typecheck`. `host` steht in `support/host.d.ts`; `driver.mjs` ist per `@type` daran gebunden. Ein paar JSDoc-Typen im Geschirr (`waitUntil`, `moveTo`, `test.extend`) und `@type {*}`-Umwandlungen in drei Stellen der Spec waren nötig; an Verhalten ändert das nichts.
- 2026-12-09, `npm run check`: Typprüfung, Lint, Tests und Qualität liefen grün auf dem auf `feature/fundament` aufgesetzten Stand (der Gesamtlauf wurde wegen Speichermangels beendet; Schritte einzeln, Tests mit `--maxWorkers=1`).
- 2026-12-09, E2E unter Linux, Stufen einzeln: `fake` 99 bestanden, 6 übersprungen, 1 fehlgeschlagen; `real` 3 bestanden, 1 übersprungen; `sprache` 1 bestanden; `englisch` 1 bestanden. Der fehlgeschlagene Fall ist „springt im Baum per Tippen, mit „Datei suchen“ über dem Baum und ohne Fußleiste (dateien/23)“ („Der Cursor steht nicht auf plan.canvas.“, `minimap.e2e.mjs`, Tippen im Baum). Er scheitert genauso ohne meine Änderung (ausgecheckter Stand von `feature/fundament` davor, einzeln mit `MINIMAP_E2E_GREP` gestartet), hat mit Viewport, Medien, Zwischenablage oder Dialogen nichts zu tun und liegt außerhalb dieses Tickets. Darum bleibt das E2E-Kriterium offen und das Ticket in `build`; `run.mjs` bricht nach der ersten Stufe ab, deshalb wurden die übrigen Stufen einzeln gestartet.
- 2026-12-09, Review: Die angehakten Kriterien halten. Geprüft: alle 23 `cdp(`-Aufrufe in `minimap.e2e.mjs` sind 1:1 durch `host.viewport.set/clear` und `host.media.emulate` ersetzt, keine Prüfung abgeschwächt oder entfernt (sonst nur `@type`-Umwandlungen); ein eingefügtes `cdp(` lässt `tests/lint/e2e-treiber.test.ts` scheitern (Probe wieder entfernt); `npm run typecheck` prüft `tests/e2e/**/*.mjs` gegen `host.d.ts` (falsche Argumenttypen und unbekannte `host.*` werden gemeldet); das Geschirr greift nicht mehr in `electron.dialog`/`electron.clipboard`; `electronApp` ist nicht mehr exportiert; keine gelockerten Lint-Regeln, keine neuen `eslint-disable`/`fallow-ignore`/Suppressions. `npm run check` lief auf `feature/fundament` (mit diesem Commit) grün. Offen bleibt nur „`npm run test:e2e` ist grün“: In der Stufe `fake` scheitert einzig „springt im Baum per Tippen … (dateien/23)“, ein Zeitrennen nach dem Neuladen, das auch vor diesem Ticket auftritt und als `dateien/26` erfasst ist. Das Kriterium braucht einen grünen E2E-Lauf unter Linux, sobald `dateien/26` behoben ist; danach kann das Ticket geschlossen werden. Nebenbei: `page-globals.d.ts` umgeht `no-explicit-any` mit `ReturnType<typeof JSON.parse>`; für Seitenglobale ohne DOM-Bibliothek vertretbar, kein Mangel.
- 2026-12-09, Review: Das offene E2E-Kriterium hält. Beleg: vollständiger `npm run test:e2e` des Koordinators unter Linux (xvfb) auf `feature/fundament` bei `5b1443a` (Ende Welle 2; enthält `002e79b` und den `dateien/26`-Fix `5376676`, per `git merge-base --is-ancestor` geprüft), grün in allen Stufen: `fake` 100 bestanden, 6 übersprungen; `real` 3 bestanden, 1 übersprungen; `sprache` 1; `englisch` 1. Nur Linux geprüft. Nachgeprüft: Kein Fall unter `tests/e2e` außerhalb von `support/` ruft `cdp(` auf (nur Treiber und Geschirr, wie im Entwurf begründet); das Geschirr importiert weder `dialog` noch `clipboard` aus `electron`. Alle Kriterien halten; Ticket geschlossen.
