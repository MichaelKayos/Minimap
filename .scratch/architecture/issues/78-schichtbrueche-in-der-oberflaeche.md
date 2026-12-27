---
stage: verify
---

# 78: Schichtbrüche in der Oberfläche beheben und per Lint halten

**Früher:** `technik/143`

**What to build:** Die Oberfläche folgt einer Schichtung aus reinen Modulen, Stores und Komponenten, aber nur aus Gewohnheit: ESLint sieht sie als ein Element. Vier Stellen brechen sie, und ein Wächter hängt am falschen Besitzer.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Reine Module importieren einen Store für eine reine Funktion: `session-picker.ts:2`, `session-switcher.ts:3` (`canOpen`). Die Funktion zieht in ein reines Modul.
- Ein Composable liegt zwischen reinen Modulen: `use-view-history.ts`. Ordner `composables/`.
- Testhilfen unter `src` importieren aus `tests/`: `components/workflow/test-support.ts:9`, `workflow-fixture.ts:9`. Nach `tests/`.
- Der `watch` in `stores/explorer.ts:101` entsteht in `follow()`, gerufen aus `FileExplorer.vue:151` in `onMounted`: Er gehört dem Bereich der Komponente, während `following` wahr bleibt. Ein erneutes Einhängen würde Ordner-Anfragen stoppen (heute harmlos wegen `v-show`). In den Aufbau des Stores.
- Lint: reine Module (`*.ts` außerhalb von `stores/`, `composables/`, `components/`) importieren weder `vue` noch `pinia` noch einen Store; kein Store importiert eine Komponente; `src/` importiert nicht aus `tests/`. Heutige Verstöße in die Unterdrückungsliste.
- Ein Teardown-Helfer statt fünf Schreibweisen ist Teil von „Overlay-Stapel“ (`useWindowKey`) und „followValue“.

## Abnahmekriterien

- [x] Die vier Brüche und der Wächter sind behoben, je mit Test.
- [x] Die Lint-Regeln sind aktiv, mit Beispielen in `tests/lint/`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
- 2026-12-09, umgesetzt. Die vier Brüche: (1) `canOpen` steht in `session-facts.ts`, `session-picker.ts` und `session-switcher.ts` importieren keinen Store mehr, die übrigen Aufrufer zogen mit (Test in `session-facts.test.ts`). (2) `use-view-history.ts` liegt in `composables/` (Test: `EnvironmentView.history.test.ts` unverändert grün, Schicht über den Lint-Test). (3) `test-support.ts` und `workflow-fixture.ts` liegen unter `tests/unit/renderer/src/components/workflow/`, die 27 Tests importieren relativ. (4) Der `watch` des Explorers entsteht beim Aufbau des Stores und wartet auf `following`; `follow()` meldet nur noch den Listener an und setzt das Flag. Neuer Test `tests/unit/renderer/src/stores/explorer.test.ts` (Beobachten erst nach `follow()`, weiter nach Ende des rufenden Bereichs, doppeltes `follow()`). Der Test „liest die Ordner beim Start“ in `FileExplorer.test.ts` wartet jetzt einen Takt, weil der Store die Ordner im nächsten Takt meldet.
- Lint: Schichten als `boundaries`-Elemente (`renderer-store`, `renderer-composable`, `renderer-component`, `renderer-pure`) und Dateikategorien (`source`, `tests`) in `eslint.config.js`, Beispiele in `tests/lint/schichten-der-oberflaeche.test.ts`. Reine Module sind `*.ts` unter `src/renderer/src` außerhalb der drei Ordner; `.vue` außerhalb von `components/` (`App.vue`) ist ausgenommen. Heutige Verstöße: 15 Einträge der Regel `boundaries/dependencies` in 14 Dateien in `eslint-suppressions.json` (vue/pinia in `announcer.ts`, `canvas/context.ts`, `canvas/document.ts`, `canvas/text-edit.ts`, `i18n.ts`, `main.ts` (2, auch Store), `now.ts`, `popup-menu.ts`, `preview/edit-model.ts`, `session-of.ts`, `status-filter.ts`, `terminal-font.ts`; Store-Import in `new-session-form.ts`, `preview/editor-session.ts`). `tests/lint/unterdrueckungen.test.ts` kennt die 14 neuen Schlüssel.
- Nicht Teil des Tickets, aus dem Lauf: Die Liste zeigt weitere reine Module, die Reaktives halten (`now.ts`, `i18n.ts`, `popup-menu.ts`, `announcer.ts`, `session-of.ts`); sie gehören nach `composables/` oder `stores/`. Das „Overlay-Stapel“/`useWindowKey` gibt es noch nicht; der Teardown-Helfer bleibt bei diesen Tickets.
- Nachgewiesen: `VITEST_MAX_WORKERS=1 npm run check` Exit 0; `npm run quality:change -- --base feature/fundament`: „No introduced issues in 49 changed files“, Exit 0. Nicht geprüft: die gestartete App und E2E (nicht ausgeführt); das Verhalten des Explorers deckt der Komponententest ab.
- 2026-12-09, Review: Alle Kriterien halten. Die 15 Einträge in `eslint-suppressions.json` sind ohne Unterdrückung genau die 15 Befunde von `boundaries/dependencies` unter `src/renderer/src`, in Dateien, die der Commit nicht berührt; sonst nichts unterdrückt oder gelockert. Der neue Store-Test schlägt mit dem alten `explorer.ts` fehl; der zusätzliche Takt in `FileExplorer.test.ts` schwächt keine Erwartung. Gezielte Tests (75 Dateien, 774 Fälle), Lint und Typprüfung grün. E2E lief für diesen Commit nicht; der nächste Lauf der Welle deckt das Beobachten des Explorers mit ab. Am Rand: der Kommentar in `go-commands.ts:35` nennt noch „`canOpen` im Store“.
