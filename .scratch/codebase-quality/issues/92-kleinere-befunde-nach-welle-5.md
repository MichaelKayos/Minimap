# 92: Kleinere Befunde nach Welle 5

**What to build:** Ein Sammelticket für kleinere Befunde aus den Wellen 3 bis 5: eine Testdatei über der Zeilengrenze, Port-Fakes am falschen Ort, Casts für Marken in Tests, Datenklumpen in den Wächter-Fabriken, weiche Befunde aus dem Standards-Review und drei Lücken in Regeln und Tests.

**Type:** task

**Blocked by:** [sessions/58](../../sessions/issues/58-status-unbekannt-vor-beendet.md), [technik/186](../../technik/issues/186-marke-sessionid-in-einem-zug.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.12, Größe M, Modell `sonnet`.

## Entwurf

Bezug: Entscheidung 19 im Gespräch nach Welle 5; „Offen für das Gespräch“ in „Stand nach Welle 3“, „Stand nach Welle 4“ und „Stand nach Welle 5“ des Plans. Ein Commit je Punkt ist erlaubt.

**Punkte** (auf `4a1d3d96` nachgeprüft):
1. `tests/unit/main/app/compose.test.ts` hat 534 Codezeilen (650 mit Leerzeilen), Grenze 450: Den Teil zu Absturzberichten und Seitenschutz in eine eigene Testdatei daneben auslagern.
2. Port-Fakes aus `tests/unit/main/sessions/sessions-fakes.ts` (59 Zeilen, dreimal `as unknown as`) ziehen nach `tests/fakes/`, voll typisiert, ohne `as unknown as`.
3. Casts für Marken in Tests: `as AttachId` in `tests/unit/main/ipc/routes/terminal.test.ts:59` weicht `attachIdFrom`; `'s1' as SessionId` in `tests/unit/shared/sessions/listed-activity.test.ts:5` weicht dem Helfer aus technik/186 (darum blockiert).
4. Die Wächter-Fabriken `createPreviewWatch` (`src/main/explorer/preview-watch.ts:94`, `showPreview` mit 7 Parametern), `createCanvasWatch` (`canvas-watch.ts:169`) und `createExplorerWatch` (`explorer/watch.ts:196`) bekommen `files`, `scopeOf` und `log` bei jedem Aufruf (Datenklumpen, bis zu 8 Parameter). Sie bekommen sie beim Bau, wie `createBoardWatch` (`src/main/workflow/watch.ts:256`).
5. Weiche Befunde aus dem Standards-Review nach Welle 4: Feature Envy in `src/renderer/src/stores/workflow-board.ts`, doppelte Starts, schreibbare Refs aus `stores/view.ts` und `stores/dialogs.ts`, halbes Register der Seiten. Je Befund zuerst nachstellen; lässt er sich nicht nachstellen oder kostet die Behebung mehr Zeremonie als sie streicht, steht das im Ticket statt eines Umbaus.
6. `urgency` in `src/shared/workflow/board.ts:267-268` setzt lückenlose Ränge voraus (`Object.keys(sessionRank).length`). Erledigt sich voraussichtlich mit sessions/58 (Rang für „unbekannt“ neben `sessionRank`); hier nachprüfen.
7. Die Ausnahme für `v-html` gilt je ganzer Datei (`allowed` der Zeile `vHtml` in `eslint.config.js:378-386`: `FilePreviewCode.vue`, `MarkdownView.vue`). Enger fassen, sodass ein weiteres `v-html` in derselben Datei auffällt (Lint-Test).
8. Der Leistungsvertrag aus terminal/53 (`tests/unit/shared/terminal/terminal-output.performance.test.ts`) zählt die Weitergaben von `outputBatcher`, nicht die Sendungen `webContents.send`. Er zählt danach die Sendungen an der Grenze zur Oberfläche, mit falscher Uhr.

## Abnahmekriterien

- [ ] Punkte 1 bis 3: `compose.test.ts` hat keine `max-lines`-Warnung mehr; unter `tests/` stehen kein `as unknown as` in Port-Fakes der Sessions, kein `as AttachId` und kein `as SessionId`.
- [ ] Punkte 4, 6, 7 und 8 sind umgesetzt, je mit Test oder Lint-Test; Zahl der Parameter der Wächter-Funktionen vorher und nachher im Ticket.
- [ ] Punkt 5: Je weichem Befund steht im Ticket die Änderung oder die Feststellung, warum er bleibt.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, Koordinator: dazu ein wackliger E2E-Fall unter macOS: `tests/e2e/fake/03-explorer-loeschen.e2e.mjs:235` (aufgeklappten Ordner löschen; `loesch.canvas` stand nach 10 s noch im Baum) scheiterte auf `eecdec9f` einmal und war im zweiten Lauf grün (Lauf 48537969599). Ursache suchen und den Fall stabil machen.
