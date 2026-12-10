# 176: `BoardWrite` für alle Schreiber des Boards und die Route

**What to build:** BoardWrite für alle Schreiber des Boards und die Route.

**Type:** task

**Blocked by:** [technik/175](175-terminals-teilen-follow-workflow-write-queue.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.10, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: technik/175, Abweichung 1; entschieden am 10. Dezember 2026. **Was:** Paket 3.4 hat das Bündel aus Board, Dateien, Pfad, Konfiguration und Sprache als `BoardWrite` (`src/main/workflow/board.ts`) nur für `write-spec.ts` und `write-sunset.ts` eingeführt; `setFeatureSunset`, `editFeature` und `assignEpic` bauen es beim Eintritt, `createTicket`, `updateTicket` und `createFeature` nehmen die Teile weiter einzeln. Alle sechs Einstiege nehmen `BoardWrite`; die Route (`src/main/ipc/routes/workflow.ts`) baut es einmal je Anfrage. Verhalten unverändert.

## Abnahmekriterien

- [ ] Kein Einstieg des Boards nimmt Board, Dateien, Pfad, Konfiguration oder Sprache als einzelne Parameter; Zahl der Parameter vorher und nachher im Ticket.
- [ ] Die Tests ändern sich nur in den Aufrufen (Objekt statt Parameter), nicht in den Erwartungen.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3 (Nachtrag nach technik/175).
