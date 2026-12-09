---
stage: build
---
# 150: Schreiben des Boards nach Aufgabe aufteilen

**What to build:** `130` hat die Entscheidungen aus `src/main/workflow/write.ts` nach `src/shared` gezogen. Das Kriterium „die Datei ist deutlich kürzer“ erfüllte das nur dem Inhalt nach: 656 Zeilen vorher, 630 nachher (heute 647 mit den Epics). Die Datei mischt vier Aufgaben: die Warteschlange je Eintrag, Tickets, Features und Specs mit Epics, Sunset. Sie wird nach diesen Aufgaben in Module geteilt; das Verhalten bleibt gleich.

**Type:** task

**Status:** ready-for-agent

Bezug: [130](130-entscheidungen-von-board-und-einrichtung-nach-shared.md), Kriterium zu `write.ts` und Kommentar mit den Zeilenzahlen. Plan: [Fundament](../specs/fundament.md), Welle 3 (Nacharbeit).

## Entwurf

- **Warteschlange und Lesen** (gemeinsam): `serially`, `queueKey`, `writeOutcome`, `readEntry`, `namesIn` und `CREATE_TRIES` in ein eigenes Modul, etwa `workflow/write-queue.ts`. `serially` hält heute eine `Map` auf Modulebene (`queues`); sie zieht mit, und der Lint-Test `tests/lint/zustand-auf-modulebene.test.ts` zählt danach nicht mehr als vorher. Ob die Warteschlange ein Objekt wird, das `compose` baut, entscheidet die Umsetzung; Pflicht ist es hier nicht.
- **Tickets:** `updateTicket`, `writeTicket`, `createTicket`, `writeNewTicket`, `prepareAssets`, `namesFor`, `writeTicketFiles`, `firstTicket`, `rewrite`.
- **Features und Specs:** `createFeature`, `ensureRoot`, `claimFeatureFolder`, `writeFeatureFiles`, `findFeature`, `writeSpec`, `editFeature`, `writeFeatureSpec`, `setExistingSpecEpic`, `assignEpic`, `assignEpicTo`.
- **Sunset:** `setFeatureSunset`, `sunsetTickets`, `writeSunsetSpec`, `reviveTickets`, `wontfix`.
- Die Routen (`ipc/routes/workflow.ts`) importieren aus den neuen Modulen; `write.ts` verschwindet oder bleibt als eines davon, nicht als Sammelstelle, die alles weiterreicht.
- `tests/unit/main/workflow/workflow.test.ts` (848 Zeilen) folgt der Teilung, soweit es die Lesbarkeit verlangt; die Fälle bleiben inhaltlich gleich.
- Nicht Teil dieses Tickets: das Gruppieren der Ordner unter `src/main` (kommt mit dem Aufräumen danach); neue Entscheidungen in `src/shared`.

## Abnahmekriterien

- [ ] Kein Modul unter `src/main/workflow/` für das Schreiben ist länger als 250 Zeilen; die Zeilen vorher und nachher stehen unter `## Comments`.
- [ ] Kein Modul reicht nur Exporte eines anderen weiter.
- [ ] Die Tests des Boards laufen ohne inhaltliche Änderung; nur Importe und Aufteilung der Dateien ändern sich.
- [ ] `tests/lint/zustand-auf-modulebene.test.ts` zählt nicht mehr als vorher.
- [ ] `npm run quality:change` ohne neuen Befund.
- [ ] `npm run check` grün.

## Comments

- 2026-12-09, angelegt aus `130` (Kriterium „deutlich kürzer“ nur dem Inhalt nach erfüllt).
