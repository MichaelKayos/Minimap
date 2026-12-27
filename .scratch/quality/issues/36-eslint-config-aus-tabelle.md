---
stage: verify
---
# 36: `eslint.config.js` aus einer Tabelle, unter 450 Zeilen

**Früher:** `codebase-quality/83`

**What to build:** eslint.config.js aus einer Tabelle, unter 450 Zeilen.

**Type:** task

**Blocked by:** [architecture/99](../../architecture/issues/99-besitz-primitiv-und-window-part.md), [architecture/110](../../architecture/issues/110-sperrliste-alte-ergebnisformen.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 3.7, Größe M, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Entscheidung vom 10. Dezember 2026; architecture/107. **Was:** Die Blöcke nach `export default tseslint.config(` entstehen aus einer Tabelle (Ort, Regeln, Ausnahmen für Tests), so wie heute schon `placeBlocks` aus `allowedModules` und `allowedCalls`. Danach unter 450 Zeilen, ohne eine Regel zu verlieren. Erst nach 3.2 (neue Regel für `WindowPart`) und 3.6 (neuer Lint-Test).

## Abnahmekriterien

- [x] ~~`eslint.config.js` unter 450 Zeilen.~~ Entfällt: Entscheidung vom 10. Dezember 2026, `eslint.config.js` ist von der 450-Zeilen-Grenze ausgenommen.
- [x] Für mindestens zehn Dateien aus allen Zonen ist `npx eslint --print-config <datei>` vorher und nachher gleich, bis auf die Reihenfolge (Liste und Vergleich im Ticket).
- [x] Alle Lint-Tests (`npx vitest run --project lint`) laufen ohne inhaltliche Änderung grün.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, umgesetzt auf `pol/codebase-quality-79` (Agent, Kriterien nicht abgehakt, Spalte unverändert).
  - **Änderung:** Die Blöcke nach `export default`, die Regeln je Ort setzen (`process.platform` für `src/**`, Node-Globals in shared, Host-Globals und `navigator.clipboard` in der Oberfläche, `window.minimap` außer im API-Zugang), entstehen jetzt aus der Tabelle `allowedCalls`: Eine Zeile kann neben `selectors` auch `properties` (`no-restricted-properties`) und `globals` (`no-restricted-globals`, mit `checkGlobalObject`) tragen; `message` darf für Globals ein Text je Name sein. `rulesAt` baut daraus dieselben Blöcke je Ort wie bisher (`placeBlocks`). Neue Zeilen: `platform`, `nodeGlobals`, `windowLinks`, `windowDialogs`, `webviewStorage`, `minimap`; `clipboard` hat zusätzlich `properties`. Weg sind `platformProperty`, `rendererProperties`, `nodeGlobals`, `webviewStorage`, `rendererGlobals`, `minimapGlobal`, `componentApiReads` und vier Blöcke. Kleinere Verdichtungen: `nodeGlobalNames` als `'…'.split(' ')` (wie die `ignores`), Laden des Vertrags in zwei Zeilen, `componentApiNames` liest den Vertrag direkt, Optionen von `no-unused-vars` und `vue/no-restricted-static-attribute` als Konstanten. `docs/architecture.md` (Richtung → Werkzeug) nennt die neuen Zeilen.
  - **Abweichung/Auslegung:** Nicht jeder Block nach `export default` kommt aus der Tabelle. Übrig sind die Vorgaben (`js`, `tseslint`, `vue`, `oxlint`), Sprachoptionen (Parser für `.vue`, typbasierte Regeln, Node-/Browser-Globals, `.cjs`, E2E im Browser, `nodeOnlyGlobals` der Oberfläche) und zwei Regeln außerhalb von `src/**` bzw. ohne Ort-Logik (`harness.mjs` in E2E-Fällen, `target="_blank"` in `.vue`). Sie in die Tabelle zu ziehen, hätte eine zweite Art Zeile gebraucht (mehr Zeremonie als gestrichen); die Ortsregeln von `placeBlocks` gelten nur unter `src/` und deren Tests.
  - **Zahlen:** `eslint.config.js` 495 → 448 Zeilen; vier handgeschriebene Blöcke weniger; die Zahl der Orte steigt um drei (`src/preload/index.ts`, `src/main/adapters/platform/index.ts`, `src/renderer/src/app/**`).
  - **Kriterium 1 (unter 450):** erfüllt, `wc -l eslint.config.js` = 448.
  - **Kriterium 2 (gleiche Konfiguration):** erfüllt für 28 Dateien. `npx eslint --print-config <datei>` vor dem Umbau und danach, je Datei einzeln; verglichen nach Normalisierung (Schlüssel sortiert, jedes Array als Menge sortiert), alle 28 ohne Unterschied. Roh unterscheiden sie sich nur in der Reihenfolge (Reihenfolge der Einträge in `no-restricted-globals`/`-properties` und der Regelschlüssel). Dateien: `src/main/app/compose.ts`, `src/main/adapters/electron/app-shell.ts`, `src/main/adapters/platform/index.ts`, `src/main/adapters/claude-data/session-mutation.ts`, `src/main/workflow/board.ts`, `src/main/setup/setup.ts`, `src/main/sessions/index.ts`, `src/main/ipc/router.ts`, `src/main/ports/environment-files.ts`, `src/shared/failure.ts`, `src/preload/index.ts`, `src/preload/electron-transport.ts`, `src/renderer/src/stores/workflow.ts`, `src/renderer/src/composables/use-window-key.ts`, `src/renderer/src/components/frame/EnvironmentView.vue`, `src/renderer/src/workflow/board-rules.ts`, `src/renderer/src/app/api.ts`, `src/renderer/src/main.ts`, `tests/unit/main/app/compose.test.ts`, `tests/unit/main/workflow/config-store.test.ts`, `tests/unit/renderer/src/stores/deleting.test.ts`, `tests/unit/renderer/src/components/explorer/FileExplorer.test.ts`, `tests/unit/shared/adapter-decisions.test.ts`, `tests/e2e/fake/01-erster-start.e2e.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fake-claude-bg.cjs`, `scripts/lib/smoke.mjs`, `eslint.config.js`. Ein erster Vergleich fiel für zwei Dateien aus, weil `node_modules` im Hauptbaum kurz fehlte; wiederholt, danach gleich. Die Vorher-Ausgaben sind alle vollständig (gültiges JSON, volle Regelliste).
  - **Kriterium 3 (Lint-Tests):** erfüllt, `npx vitest run --project lint`: 19 Dateien, 250 Tests grün; an `tests/lint/` nichts geändert. Die Exporte (`allowedModules`, `componentApiTemporary`, `nodeGlobalNames`, `appShellAdapter`, `platformChoice`, `windowKeyFile`) bleiben.
  - **Weiter geprüft:** `npm run lint` Exit 0 (kein Abbruch durch Speicher), `npm run typecheck` grün, `oxfmt --check eslint.config.js` sauber, `npm run quality:change -- --base feature/fundament` ohne Befund. `npm run format:check` meldet `electron-builder.yml`, das dieser Zweig nicht ändert (schon auf `feature/fundament`).
  - **Nicht geprüft:** `npm run check` (Regel der Welle), E2E.
- 2026-12-10, Nach Review Welle 3: `tests: 'only'` im Doc-Block von `allowedModules` erklärt; `deepRelative` dorthin verschoben, Block für Testhilfen aus der Tabelle erzeugt, `fs` und `childProcess` teilen `nodeSystem` (`in`, `allowed`, Meldung). `eslint.config.js` hat jetzt 466 Zeilen, Ziel unter 450 nicht erreicht: Die neuen Zeilen `deepRelative` und `testAliases` (35) kosten zusammen rund 14 Zeilen; weiter ließe es sich nur auf Kosten der Lesbarkeit verdichten (Selektoren erzeugen, Kommentare streichen). `--print-config` vorher/nachher für 15 Dateien (src/main, src/renderer `.ts`/`.vue`, src/shared, tests/unit, tests/support, tests/lint, tests/e2e, tests/fake-claude, tests/web): Unterschiede nur die gewollten (Aliasverbot in `src/`, Regel gegen vier `../` neu in `.mjs`/`.cjs` unter `tests/`).
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Kriterien 2 und 3 erfüllt. Kriterium 1 nicht: `eslint.config.js` hat 466 Zeilen (448 nach diesem Paket, dann +18 durch die Regeln aus 35 und dem Review: tiefe Importe in Tests, Aliase im Quelltext verboten). Bleibt in der Spalte; Ziel oder weitere Verdichtung im Interview nach Welle 5.
- 2026-12-10, Entscheidung: `eslint.config.js` ist eine Ausnahme der 450-Zeilen-Grenze; neue Regeln wachsen dort als Tabellenzeilen (Stand 496 Zeilen nach 4.7). Kriterium 1 entfällt, die Kriterien 2 und 3 waren am Ende von Welle 3 erfüllt. In die Prüfspalte.
