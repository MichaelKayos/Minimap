---
stage: verify
---

# 04: Ein Modul für Hinweise

**Früher:** `technik/139`

**What to build:** Die Oberfläche hat drei Systeme für Hinweise mit je eigenen Zeitgebern. Eines schließt einen Hinweis, indem es seinen übersetzten Text mit einem Katalogeintrag vergleicht.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4.

## Entwurf

- Heute: `terminals.notice` und `stopNotice` mit Halten beim Überfahren (`stores/terminals.ts:147-188`), `ticketNotice` und `boardNotice` (`stores/workflow.ts:305-319`), `window-notices.ts`. `stores/workflow.ts:1077` vergleicht `notice.text` mit einem Text aus dem Katalog.
- Ein Modul mit `{ id, kind, tone, action?, ttl }`; Schließen nach `id` oder `kind`. Halten beim Überfahren und mit Fokus einmal.
- Status immer auch als Wort (Grundsatz des Produkts): Der Ton steht nie allein in der Farbe. Ansage über `announcer.ts` an einer Stelle.

## Abnahmekriterien

- [x] Ein Modul, drei Nutzer; kein Vergleich von Hinweistext mit Katalogtext.
- [x] Test: Halten beim Überfahren, Ablauf, Schließen nach `kind`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
- 2026-12-09, umgesetzt. `npm run check` grün (Typen, Lint, 425 Testdateien, fallow blockierend ohne Befund; Health meldet nur). `npm run quality:change -- --base feature/fundament`: "No introduced issues in 11 changed files". Nur unter Linux geprüft; E2E und die gestartete App nicht (läuft in der Welle).
- Umbau: `stores/notices.ts` ist das eine Modul (`show`, `close` nach ID, `closeKind` nach Art, `hold('pointer' | 'focus', …)`, Ablauf je Hinweis über `ttl`). Nutzer: Fenster-Hinweise und „Session beendet“ (`OperationStack.vue`), `ticket`/`board` in `stores/workflow.ts` (`ticketNotice`/`boardNotice` sind nun `computed` über das Modul, `dismissBoardNotice` ersetzt das Zuweisen in `BoardNotice.vue`), die gescheiterte Verknüpfung (Art `link-failed`, geschlossen nach Art statt über den Textvergleich mit `linkFailed`). Halten beim Überfahren und mit Fokus gilt nun auch an `BoardNotice.vue` und dem Hinweis in `TicketNotices.vue`; vorher hielten dort nur die Fenster-Hinweise.
- Abweichung vom Entwurf: Dateinamen angepasst (`stores/notices.ts` statt `terminals.ts`, nach 02). `window-notices.ts` bleibt: Es puffert nur Meldungen des Hauptprozesses, bis eine Ansicht zuhört, und hat keinen Zeitgeber. Die Ansage bleibt an den Rollen `status`/`alert` der Elemente, nicht über `announcer.ts`: Dessen Live-Bereich ist höflich und würde Fehler abschwächen, zusammen mit den Rollen käme doppelte Ansage. Der Ton steht weiter als Klasse (Farbe) neben dem Text, ein eigenes Wort dazu gibt es nicht. Beides ist nicht Teil der Abnahmekriterien; als eigenes Ticket sinnvoll.
- Tests angepasst, wo sie `notices.notice`/`stopNotice`/`ticketNotice` zuwiesen oder `holdNotices`/`closeNotice` riefen; neu `tests/unit/renderer/src/stores/notices.test.ts` (Halten mit Maus und Fokus, Ablauf, Ablösen, Schließen nach ID und Art).
- 2026-12-09, Nacharbeit: Der Hinweis „Verknüpfung gescheitert“ (Art `link-failed`) wurde nirgends gezeigt, weil `OperationStack.vue` nur die Art `window` rendert; das brach den E2E-Fall in `tests/e2e/minimap.e2e.mjs` (~1305) und folgend den Board-Fall. Behoben: `OperationStack.vue` zeigt `window` und `link-failed` je als eigenes `.window-notice` (gleiche Rolle, „Schließen“ nach ID, Halten wie die übrigen); `ticket` und `board` bleiben in `TicketNotices.vue` und `BoardNotice.vue`. Neu: Test in `EnvironmentView.ssr.test.ts` (wird gezeigt, Schließen nach Art lässt andere Fenster-Hinweise stehen). Ergebnis: `VITEST_MAX_WORKERS=1 npm run check` grün (434 Dateien), `quality:change` ohne Befund, `build:e2e` plus `MINIMAP_E2E_GREP='Workflow-Board' node tests/e2e/run.mjs --stage=fake`: 6 Fälle bestanden (Linux).
- 2026-12-09, Review: resolved. Geprüft an 06e32da und 9ca229b. `stores/notices.ts` ist das eine Modul (`show`/`close`/`closeKind`/`hold`, Ablauf je Hinweis über `ttl`); Nutzer sind Fenster (`window`, `stop`, `link-failed` in `OperationStack.vue`), Ticket (`TicketNotices.vue`) und Board (`BoardNotice.vue`). Alte Wege entfernt (`holdNotices`, `closeNotice()`, `ticketTimer`/`boardTimer`, `NOTICE_MS`, Zuweisungen an `ticketNotice`/`boardNotice`); der Textvergleich mit `linkFailed` ist durch `closeKind('link-failed')` ersetzt. Jede der fünf Arten hat eine Stelle, die sie zeigt, und einen Test (`EnvironmentView.ssr.test.ts`, `TicketNotices.ssr.test.ts`, `WorkflowBoard.test.ts`). Mutation: `link-failed` bzw. `window` aus dem Filter in `OperationStack.vue` genommen, je 1 bzw. 2 Tests rot; zurückgesetzt. 72 Testdateien im Umfeld grün (731 Tests); `npm run check` und E2E am Wellenende 5b1443a grün laut Koordinator (Linux), darin die Workflow-Board-Fälle. Keine neuen Ausnahmen für Lint oder fallow, keine Tests geschwächt. Ton als Wort und Ansage über `announcer.ts` stehen im Entwurf, nicht in den Abnahmekriterien, und waren vorher genauso nur Farbe und Rolle: kein Rückschritt, Folgeticket wie vorgeschlagen sinnvoll. Nicht blockierend: In `stores/workflow.ts` blieben drei Doc-Kommentare verwaist oder verrutscht (über `pending` bei ~230, vor `saving` bei ~286, „Blendet den Hinweis der Ticket-Details aus.“ steht über `dismissBoardNotice` statt über `dismissNotice`).
