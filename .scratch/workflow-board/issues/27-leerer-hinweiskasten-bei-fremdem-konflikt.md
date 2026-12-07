# 27: Leerer Hinweiskasten bei Konflikt an einem anderen Ticket

**Früher:** `ai-workflow/27`

**What to build:** Steht ein Konflikt an einem anderen Ticket offen und gibt es keine Meldung, zeigen die Ticket-Details einen leeren Hinweiskasten.

**Type:** bug

**Status:** resolved

## Was passiert

Steht ein Konflikt an einem anderen Ticket offen und gibt es keine Meldung, zeigen die Ticket-Details einen leeren Hinweiskasten.

## Was passieren sollte

Der Hinweiskasten erscheint nur, wenn er für das offene Ticket etwas zeigt: eine Meldung, die Knöpfe zum Konflikt dieses Tickets oder eine gescheiterte Verknüpfung.

## Schritte zum Nachstellen

1. In Ticket #02 einen Konflikt erzeugen (Datei von außen ändern, dann ein Kriterium anklicken), den Konflikt nicht auflösen.
2. Ticket #03 öffnen.
3. Unter den Reitern steht ein leerer Kasten.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [x] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Bedingung in `TicketDetails.vue`: `v-if="workflow.ticketNotice || workflow.conflict"` prüft nicht, ob `workflow.conflict.path` das offene Ticket ist. Gefunden beim Redesign (Commit `6e170d2`), nicht im Fenster nachgestellt.
- Behoben: `TicketNotices.vue` zeigt den Kasten nur nach `showsNotices` (`src/renderer/src/workflow-notices.ts`, Test in `workflow-notices.test.ts`): Meldung, Konflikt dieses Tickets (`pending` je Pfad) oder gescheiterte Verknüpfung. Schritte im Fenster noch nicht nachgestellt.
- Behoben in der UI/UX-Runde vom 7. Dezember 2026; der E2E-Fall `Workflow-Board (workflow-board/09)` stellt die Schritte nach und läuft durch. Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
