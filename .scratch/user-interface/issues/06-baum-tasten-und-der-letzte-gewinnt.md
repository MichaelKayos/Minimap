---
stage: verify
---
# 06: Baum-Tasten der Sessions als reines Modul; ein Helfer „der Letzte gewinnt“

**Früher:** `technik/141`

**What to build:** Die Tastatur im Dateibaum ist ein reines Modul mit Tests, die im Baum der Sessions steht in der Komponente (`navigate`: 0 % getestet, CRAP 210, fallows riskanteste Datei). „Nur die letzte Antwort zählt“ ist fünfmal von Hand geschrieben.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4.

## Entwurf

- `SessionTree.vue:238-306` nach dem Muster von `explorer-keys.ts` in ein reines Modul; `TYPE_AHEAD_MS` steht doppelt (`SessionTree.vue:237`, `explorer-navigation.ts:8`). Dazu die Platzierung des Tipps (`:381-450`).
- `latest()` als Helfer: gibt je Aufruf eine Prüfung „bin ich noch der Letzte?“. Ersetzt `ReadingView.vue:161`, `SetupDialog.vue:65`, `WorkflowConfigDialog.vue:128`, `StartPage.vue:60`, `stores/terminals.ts:808`.
- `TerminalPane.vue:325-397` (`attach`, fallow kritisch): die Abfolge in ein reines Modul neben `attach-queue.ts`.
- Überschneidung mit `testarchitektur/32`, `testarchitektur/33` und `testarchitektur/36` (CRAP-Tests): dort abhaken, was hier entsteht.

## Abnahmekriterien

- [x] `SessionTree.vue` und `TerminalPane.vue` haben keinen kritischen fallow-Befund mehr.
- [x] Die Tastatur des Session-Baums hat Tests als Tabelle wie `explorer-keys`.
- [x] Die fünf Stellen nutzen `latest()`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
- 2026-12-09, umgesetzt (Linux). `VITEST_MAX_WORKERS=1 npm run check` grün (428 Testdateien, 4629 Tests); `npm run quality:change -- --base feature/fundament`: „No introduced issues in 18 changed files“ (11 geerbte Befunde ausgeschlossen).
- Abweichungen vom Entwurf, Namen und Zeilen waren veraltet: `SetupDialog.vue` liegt in `components/setup/`, `WorkflowConfigDialog.vue` in `components/workflow/`; `stores/terminals.ts:808` ist nach 136 `switchSession` (`switchRequest`). Die fünf Stellen: `ReadingView`, `StartPage`, `SetupDialog`, `WorkflowConfigDialog`, `stores/terminals.ts`. `latest()` steht in `src/renderer/src/latest.ts`: `const next = latest()`, je Auftrag `const isLatest = next()`, danach `isLatest()`. In `StartPage` macht ein Aufruf ohne gelesene Prüfung laufende Abfragen ungültig (die Meldung `onOverviewsChanged` liefert den Stand selbst).
- Neu: `session-tree-keys.ts` (`treeKey`, rein, Tests als Tabelle in `tests/unit/renderer/src/session-tree-keys.test.ts`), `session-tree-tip.ts` (Platz des Tooltips, `tipSpot` und `tipTop`), `typed-word.ts` (`TypedWord` und `TYPE_AHEAD_MS`, einmal; `explorer-navigation.ts`' `TypeAhead` und der Session-Baum nutzen es). `TypedWord` steht nicht in `explorer-navigation.ts`, weil fallow sonst `TreeRow` dort und in `session-tree.ts` als doppelten Export meldet, sobald `SessionTree.vue` beide importiert.
- Verhaltensdetail: Die Tastentabelle ist eine `Map`; ein Tastenname wie `constructor` trifft nicht mehr die Eigenschaften von `Object`.
- `TerminalPane.vue`: `attach` hatte nur noch „moderate“ (nicht mehr kritisch); zerlegt in `listen`, `ended`, `afterAttach` und `bindKeys` (Tastatur aus `onMounted`, damit dessen Zeilenverschiebung kein „neuer“ Befund wird). Rein und getestet ist nur `exitFollowUp` in `attach-outcome.ts`; die Abfolge des Anhängens (Warteschlange, Layout, Größe) selbst ist nicht in ein reines Modul gezogen, sie besteht aus Aufrufen von Store, API und Terminal. fallow meldet weder `navigate` noch `attach` mehr.
- `SessionTree.vue`: `tipNode` über `sessionNodeOf` vereinfacht, aus demselben Grund (Zeilenverschiebung).
- Weitere Stellen mit derselben Hand-Zählung, nicht umgestellt (nicht unter den fünf): `components/workflow/TicketReferences.vue` (`existingRequest`), `components/workflow/TicketImageView.vue` (`request`, mit zusätzlichem Aufräumen beim Abbau).
- `testing/76`, `testing/77`, `testing/80` nicht abgehakt: Ihre Kriterien nennen alte Zeilen. Berührt: 29 `attach`, `activate`, `onMounted` (`attach` und `onMounted` melden bei fallow nichts mehr), 25 `switchSession`.
- Nicht geprüft: Windows, macOS, E2E, die gestartete App (Tastatur im Baum und Tooltip von Hand).
- 2026-12-09, Review: hält. `treeKey` Fall für Fall gegen das alte `navigate` verglichen (Abbruch bei Fremdziel und Modifikatoren ohne `preventDefault`, Menü ohne `preventDefault`, Leerzeichen nur beim Tippen, sonst `stay`), gleich; `tipSpot`/`tipTop` rechnen wie vorher. `latest()` an allen fünf Stellen, auch in `catch`/`finally`; Mutation (`mine <= last`) lässt `latest.test.ts` und `WorkflowConfigDialog.test.ts` fallen. `attach` nur zerlegt, Reihenfolge unverändert. fallow: kein Befund mehr für `SessionTree.vue` und `TerminalPane.vue` (CRAP über Schwelle 0). Keine neuen Ausnahmen für Lint oder fallow. Wellenlauf bei 5b1443a grün (check, E2E). Anmerkung: `session-tree-tip.ts` hat keinen eigenen Unit-Test, nur die E2E zum Tooltip; nicht Teil der Kriterien.
