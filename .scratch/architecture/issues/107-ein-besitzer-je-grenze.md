---
stage: verify
---

# 107: Ein Besitzer je Grenze: fallow für Richtungen, ESLint für Modul-Listen

**Früher:** `codebase-quality/75`

**What to build:** Richtungen zwischen Zonen prüft nur fallow, ESLint nur noch die Listen erlaubter Module aus einer Tabelle; `eslint.config.js` unter 450 Zeilen.

**Type:** task

**Blocked by:** quality/33

**Status:** ready-for-agent

Plan: [Politur](../specs/politur.md), Paket 0.4. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7 und 5.2. **Was:** Die Richtungen zwischen den Zonen prüft nur noch fallow (`.fallowrc.jsonc`); die doppelten Regeln in `eslint-plugin-boundaries` entfallen. ESLint behält die Listen erlaubter Module (`electron`, `node:fs`, `node-pty`, …), erzeugt aus einer Tabelle `{ Modul → erlaubte Globs }`, statt in neun Blöcken wiederholt. Das Modell der Oberfläche ist in beiden Werkzeugen dasselbe (Zone für `composables/`; `canvas/`, `preview/`, `search/` als reine Module). Die Regeln für `src/main/features/*` fallen weg (siehe Paket 2.8).

## Abnahmekriterien

- [x] Jede Richtung steht in genau einem Werkzeug; eine Tabelle in `docs/architecture.md` sagt, welches.
- [x] Je Richtung ein Test, der einen Verstoß in einer erfundenen Datei findet.
- [x] `eslint.config.js` hat unter 450 Zeilen; die Meldungen von `npm run lint` für die echten Dateien sind vorher und nachher gleich (Vergleich im Ticket).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.

- 2026-12-09, umgesetzt im Arbeitsbaum `pol/codebase-quality-75` (nichts abgehakt, Status unverändert).

  **Was sich geändert hat**
  - `eslint-plugin-boundaries` ist entfernt (Regel, Elemente, `policies`, Regeln für `src/main/features/*`), mit ihm `eslint-import-resolver-typescript` (nur boundaries las ihn) und dessen Eintrag in `ignoreDependencies` von `.fallowrc.jsonc`. `package.json` und `package-lock.json` per `npm uninstall --package-lock-only`; `npm install` im Hauptbaum steht noch aus.
  - `eslint.config.js`: eine Tabelle `allowedModules` (Modul → erlaubte Globs; optional `in`, `messageIn`, `tests`, `source` für `import()`/Typimporte) und eine Tabelle `allowedCalls` (`ipcMain`, `app.getPath` …, Zwischenablage, `api.*` in Komponenten, `keydown` am Fenster). Aus beiden entsteht je Ort ein Block für `no-restricted-imports` und `no-restricted-syntax` (Orte = alle Globs der Tabellen, genauere zuerst, wie die Zonen von fallow; je Ort ein Block für den Quelltext und einer für seine Tests). Neu in der Tabelle, vorher nur in boundaries: `node-pty`, `chokidar`, Node-Module und `electron` für shared/ports, `vue`/`pinia` für reine Module der Oberfläche. Die Node-Module kommen aus `builtinModules` (vorher in der Oberfläche nur `fs`, `path`, `child_process`, `node:*`).
  - `.fallowrc.jsonc`: Oberfläche wie in ESLint: Zone `renderer-composables`; `canvas/`, `preview/`, `search/` sind reine Module (Zone `renderer`, ohne Store und Komponente; Composables erlaubt, denn zehn reine Module holen `useI18n`/Typen aus Composables); Zone `renderer-entry` (`index.html`, `main.ts`), die keine Zone importieren darf. Neu Spiegelzonen `test-*` für `tests/unit/**` (erben die Richtungen ihres Ordners, wie früher über boundaries) und eine Zone `tests` ohne Regel, die keine Quellzone importieren darf (vorher ESLint: „src importiert nichts aus tests/“). `test-ipc` darf Adapter (Tests der Routen bauen echte Adapter auf).
  - Bei ESLint bleiben zwei Richtungen im Hauptprozess, weil ihre Ratsche in `eslint-suppressions.json` je Datei zählt: Adapter nur als Typ (8 der 26 Unterdrückungen) und Board/Einrichtung ohne Explorer. Steht so in `.fallowrc.jsonc` und `docs/architecture.md`.
  - `docs/architecture.md`: Tabelle „Richtung → Werkzeug“ mit genau einem Werkzeug je Regel; Spalte „Darf importieren“ der Oberfläche nach den neuen Zonen. `docs/howto/port-mit-adapter.md`: `allowedModules` statt `policies`.

  **Vergleich ESLint** (`npx eslint . -f json`, wie `npm run lint`, vorher und nachher; Datei, Zeile, Regel, Meldung): gleich. Vorher und nachher 0 Meldungen und 26 unterdrückte, alle `no-restricted-imports` (12 `electron`, 4 `node:fs/promises`, 2 `node:fs`, 3 `adapters/chokidar`, 3 `adapters/claude-cli`, 2 `adapters/platform`). `boundaries/dependencies` meldete vorher 0 für echte Dateien. Zusätzlich die wirksame Konfiguration für 1 246 Dateien (alle unter `src/` und `tests/`, darunter gut 50 ausgedachte Probedateien) per `calculateConfigForFile` verglichen: Im Hauptprozess fällt keine Einschränkung weg; hinzu kommen `node-pty`/`chokidar` als `no-restricted-imports` (vorher boundaries), Node-Module und `electron` statisch in shared/ports, und in der Oberfläche einheitliche Meldungen (Node-Module: eine Meldung statt zwei Wortlauten; `import('electron')` mit der Meldung der Oberfläche).

  **Vergleich fallow** (`npm run quality`): vorher und nachher `dead-code` 1 Warnung (`vue-eslint-parser`, geerbt), `architecture --cycles` 0, `architecture --boundaries` 0, Duplikate 338 Zeilen in 14 Dateien, Health 61 über der Schwelle. `npm run quality:change -- --base feature/fundament`: kein neuer Befund.

  **Probe für entfallene ESLint-Richtungen**: `tests/lint/richtungen.test.ts` legt einen ausgedachten Baum mit der echten `.fallowrc.jsonc` an (`boundaryViolations` in `tests/lint/proben.ts`) und erwartet je Richtung genau die Stelle: 34 verbotene Richtungen (alle früheren boundaries-Fälle mit denselben Probedateien: shared → main/adapters/preload/Oberfläche, ports/adapters → …, Funktion/page/explorer/Test → ipc, Preload/Oberfläche → main, Store → Komponente, reines Modul → Store, alle Schichten → Einstieg, Quelltext → tests/, Test von shared → main) und ein Test, dass 18 erlaubte Richtungen durchgehen. Gegenprobe: `renderer-stores` darf Komponenten → zwei Tests rot.

  **Zeilen**: `eslint.config.js` vorher 906, nachher 444. `.fallowrc.jsonc` 165 → 248 (Spiegelzonen). `tests/lint/` 1 848 → 1 884.

  **Tests** (`npx vitest run --project lint`): vorher 179 in 15 Dateien, nachher 207 in 16. `grenzen` 59 → 55 (vier Richtungsfälle nach `richtungen`), `schichten-der-oberflaeche` 8 → 5 (nur noch `vue`/`pinia`; die Richtungen nach `richtungen`), `richtungen` neu 35. `npm run typecheck`, `npm run lint`, `npm run quality` grün; `npm run check` und volles `npm test` nicht ausgeführt (Speicher).

  **Abweichungen, bewusst**: Tests sind von den Modul-Listen frei außer SDK, Claude-Dateien, Plattform-Objekt und `chokidar` (wie bisher); `electron`, `node-pty` und Node-Module in `tests/unit/shared` meldete vorher boundaries, jetzt niemand (kein echter Fall). Hinweis: `npm uninstall --package-lock-only` hat im geteilten `node_modules` die versteckte Datei `.package-lock.json` neu geschrieben; die Pakete liegen noch da, `npm ls --depth=0` im Hauptbaum endet mit 0.
- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
