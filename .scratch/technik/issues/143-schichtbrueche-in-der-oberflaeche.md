# 143: Schichtbrüche in der Oberfläche beheben und per Lint halten

**What to build:** Die Oberfläche folgt einer Schichtung aus reinen Modulen, Stores und Komponenten, aber nur aus Gewohnheit: ESLint sieht sie als ein Element. Vier Stellen brechen sie, und ein Wächter hängt am falschen Besitzer.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Reine Module importieren einen Store für eine reine Funktion: `session-picker.ts:2`, `session-switcher.ts:3` (`canOpen`). Die Funktion zieht in ein reines Modul.
- Ein Composable liegt zwischen reinen Modulen: `use-view-history.ts`. Ordner `composables/`.
- Testhilfen unter `src` importieren aus `tests/`: `components/workflow/test-support.ts:9`, `workflow-fixture.ts:9`. Nach `tests/`.
- Der `watch` in `stores/explorer.ts:101` entsteht in `follow()`, gerufen aus `FileExplorer.vue:151` in `onMounted`: Er gehört dem Bereich der Komponente, während `following` wahr bleibt. Ein erneutes Einhängen würde Ordner-Anfragen stoppen (heute harmlos wegen `v-show`). In den Aufbau des Stores.
- Lint: reine Module (`*.ts` außerhalb von `stores/`, `composables/`, `components/`) importieren weder `vue` noch `pinia` noch einen Store; kein Store importiert eine Komponente; `src/` importiert nicht aus `tests/`. Heutige Verstöße in die Unterdrückungsliste.
- Ein Teardown-Helfer statt fünf Schreibweisen ist Teil von „Overlay-Stapel“ (`useWindowKey`) und „followValue“.

## Abnahmekriterien

- [ ] Die vier Brüche und der Wächter sind behoben, je mit Test.
- [ ] Die Lint-Regeln sind aktiv, mit Beispielen in `tests/lint/`.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
