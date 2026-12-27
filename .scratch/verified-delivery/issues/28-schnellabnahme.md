---
stage: verify
---

# 28: Schnellabnahme mit Rücknahme

**What to build:** Vollständig nachgewiesene Tickets mit einer bewussten Aktion abschließen und die letzte Schnellabnahme kurzzeitig rückgängig machen.

Plan: [Prüfen und Abnehmen](../spec.md), Q4, Q51, Q52, Q60, Q64. [Übergabe und Prüfwege](../../verified-delivery/specs/uebergabe.md).

**Type:** task

**Blocked by:** 08, 14, 24, 17, 12

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Bei vollständig nachgewiesener Arbeit ohne ausstehende Prüfungen, Beanstandungen, Rückfragen oder ungeklärte Zusatzänderungen genügt ein Klick. Die Aktion lässt sich zeitlich begrenzt rückgängig machen, auch nach dem Wechsel zum nächsten Ticket. Bei Abweichungen bleibt die Rückfrage (Q52).
- [x] Schnellabnahme nur bei vollständiger, eindeutiger Prüfung. Bei offenen Änderungen, fehlendem Stand, offenen Antworten oder Widerspruch bleibt die Warnung. Manuelle Kriterien zeigen wie im Referenzfall #16 die Bestätigung mit Stand und Anzahl.
- [x] Rückgängig ist 15 Sekunden verfügbar. Den früheren Zustand nur bei unveränderter Ticketfassung wiederherstellen. Nach externer Änderung Ursache nennen und keine fremden Daten überschreiben.
- [x] Tests mit kontrollierter Uhr für 14 und 16 Sekunden, Fokus auf Abbrechen bei Warnung, Ticketwechsel und konkurrierende Änderung. Die Einbindung in die Serie prüft pruefliste/03.

## Comments

- 2026-12-15 · Übergabe an den Autopilot nach Nutzerfreigabe. Die Blocker gelten bis zum Abschluss im Hauptordner.
- 2026-12-15 · 696c3ffc9, 686445be2, 8484dc038 · gebaut in Welle 14, Prüfung am Ende.
- 2026-12-15 · PR #68, Stand `072bc280f` · `npm run check` und `npm run quality:change -- --base origin/main` bestanden. E2E mit simulierten Anbietern bestanden (259 Fälle, einer übersprungen). [Prüfprotokoll, frühere Fehler und manuelle Prüfung](../../verified-delivery/specs/umsetzung.md).
- 2026-12-17 Review-Befund behoben: eine übernommene Empfehlung macht die unabhängige Review nicht mehr veraltet, die Schnellabnahme bleibt möglich (e15d38651)
- 2026-12-17 Review-Befund behoben: eine schon übernommene Empfehlung wird nicht doppelt geschrieben, der Knopf verschwindet (746b7061c)
- 2026-12-17 Review-Befund behoben: Minimaps eigene Prüfartefakte (Ticket-Markdown, issues/assets/, issues/runbooks/) sperren Schnellabnahme, Wiederholung und Rückgabe-Snapshot nicht mehr (1aaea332d, 533f0af11)
- 2026-12-17 Review-Befund behoben: Fachlogik aus IPC-Routen und app/ in Funktionsordner verschoben (workflow/, independent-review/), Verhalten unverändert (2d7bc3655)
