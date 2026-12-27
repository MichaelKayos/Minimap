---
stage: verify
---
# 83: Schreiben des Boards nach Aufgabe aufteilen

**Früher:** `technik/150`

**What to build:** `71` hat die Entscheidungen aus `src/main/workflow/write.ts` nach `src/shared` gezogen. Das Kriterium „die Datei ist deutlich kürzer“ erfüllte das nur dem Inhalt nach: 656 Zeilen vorher, 630 nachher (heute 647 mit den Epics). Die Datei mischt vier Aufgaben: die Warteschlange je Eintrag, Tickets, Features und Specs mit Epics, Sunset. Sie wird nach diesen Aufgaben in Module geteilt; das Verhalten bleibt gleich.

**Type:** task

**Status:** resolved

Bezug: [130](71-entscheidungen-von-board-und-einrichtung-nach-shared.md), Kriterium zu `write.ts` und Kommentar mit den Zeilenzahlen. Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Warteschlange und Lesen** (gemeinsam): `serially`, `queueKey`, `writeOutcome`, `readEntry`, `namesIn` und `CREATE_TRIES` in ein eigenes Modul, etwa `workflow/write-queue.ts`. `serially` hält heute eine `Map` auf Modulebene (`queues`); sie zieht mit, und der Lint-Test `tests/lint/zustand-auf-modulebene.test.ts` zählt danach nicht mehr als vorher. Ob die Warteschlange ein Objekt wird, das `compose` baut, entscheidet die Umsetzung; Pflicht ist es hier nicht.
- **Tickets:** `updateTicket`, `writeTicket`, `createTicket`, `writeNewTicket`, `prepareAssets`, `namesFor`, `writeTicketFiles`, `firstTicket`, `rewrite`.
- **Features und Specs:** `createFeature`, `ensureRoot`, `claimFeatureFolder`, `writeFeatureFiles`, `findFeature`, `writeSpec`, `editFeature`, `writeFeatureSpec`, `setExistingSpecEpic`, `assignEpic`, `assignEpicTo`.
- **Sunset:** `setFeatureSunset`, `sunsetTickets`, `writeSunsetSpec`, `reviveTickets`, `wontfix`.
- Die Routen (`ipc/routes/workflow.ts`) importieren aus den neuen Modulen; `write.ts` verschwindet oder bleibt als eines davon, nicht als Sammelstelle, die alles weiterreicht.
- `tests/unit/main/workflow/workflow.test.ts` (848 Zeilen) folgt der Teilung, soweit es die Lesbarkeit verlangt; die Fälle bleiben inhaltlich gleich.
- Nicht Teil dieses Tickets: das Gruppieren der Ordner unter `src/main` (kommt mit dem Aufräumen danach); neue Entscheidungen in `src/shared`.

## Abnahmekriterien

- [x] Kein Modul unter `src/main/workflow/` für das Schreiben ist länger als 250 Zeilen; die Zeilen vorher und nachher stehen unter `## Comments`.
- [x] Kein Modul reicht nur Exporte eines anderen weiter.
- [x] Die Tests des Boards laufen ohne inhaltliche Änderung; nur Importe und Aufteilung der Dateien ändern sich.
- [x] `tests/lint/zustand-auf-modulebene.test.ts` zählt nicht mehr als vorher.
- [x] `npm run quality:change` ohne neuen Befund.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `71` (Kriterium „deutlich kürzer“ nur dem Inhalt nach erfüllt).
- 2026-12-09, umgesetzt. `write.ts` (647 Zeilen) ist entfallen, neu: `write-queue.ts` (60), `write-ticket.ts` (179), `write-feature.ts` (160), `write-spec.ts` (123), `write-sunset.ts` (149). Keines reicht Exporte weiter; die Routen, `setup.ts`, `templates.ts` und `repo-config.ts` importieren aus dem jeweiligen Modul. Gemeinsame Funktionen werden von dem Modul exportiert, das sie braucht, ohne Kreis: `write-ticket` und `write-spec` hängen nur an `write-queue`, `write-feature` an Spec und Ticket, `write-sunset` an Spec und Ticket.
- Abweichungen vom Entwurf: (1) Features und Specs in zwei Module (`write-feature.ts`, `write-spec.ts`), weil beide zusammen über 250 Zeilen kämen. Zu `write-spec.ts` gehören `findFeature`, `writeSpec`, `editFeature`, `writeFeatureSpec`, `assignEpic`, `assignEpicTo`; `setExistingSpecEpic` bleibt bei `createFeature`. (2) `rewrite` und `wontfix` liegen in `write-sunset.ts` statt bei den Tickets: Beide gehören zum Einstellen und teilen sich mit ihm `SUNSET_TRIES`; `writeTicket` ist dafür exportiert. (3) `CREATE_TRIES` bleibt in `write-ticket.ts`, da nur dort benutzt. (4) `firstTicket` liegt bei `createFeature`, das es aufruft. (5) `serially` und `queues` blieben Funktion und Map auf Modulebene (unverändert eine Map, nur in `write-queue.ts`); die Warteschlangensemantik ist Zeile für Zeile dieselbe wie in `71`. Kein Objekt aus `compose`.
- Tests: `tests/unit/main/workflow/workflow.test.ts` bleibt eine Datei (sie prüft das Board über echte Dateien, nicht je Modul); geändert nur die Importe. `tests/unit/main/ipc/routes/workflow.test.ts`: die Mocks folgen den Modulen. `tests/lint/grenzen.test.ts`: die Pfade `write.ts` zeigen auf `write-ticket.ts` (dieselbe Regel gilt im ganzen Ordner `workflow/`).
- Läufe vor dem Rebase: `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (482 Dateien, 5317 Tests grün), `npm run test:pty` Exit 0, `npm run quality:change -- --base feature/fundament`: „No introduced issues in 13 changed files“. `docs/review/*.md` nennen `write.ts` noch als Fundstelle (historische Berichte), nicht angefasst. E2E nicht gelaufen; nichts für Windows oder macOS geprüft.
- 2026-12-09, Review: reine Verschiebung bestätigt. Alle Deklarationen aus `write.ts` (a72fb8a2^) Rumpf für Rumpf gegen die fünf neuen Module verglichen: identisch, keine fehlt, keine neu; nur zusätzliche `export` für `findFeature`, `namesIn`, `queueKey`, `readEntry`, `writeSpec`, `writeTicket`. Keine Weiterreichung, eine `Map` (`queues` in `write-queue.ts`). Tests nur Importe/Mocks/Pfade geändert; `npx vitest run` für Board-, Routen-, `grenzen`- und `zustand-auf-modulebene`-Test: 141 grün. `npm run quality:change -- --base a72fb8a2^`: keine neuen Befunde. Hinweis ohne Folge: Kommentare in `src/shared/workflow/apply-change.ts:3`, `src/main/adapters/node-files/write.ts:180` und `src/main/adapters/node-files/resolve.ts:5` nennen noch `workflow/write(.ts)`.
