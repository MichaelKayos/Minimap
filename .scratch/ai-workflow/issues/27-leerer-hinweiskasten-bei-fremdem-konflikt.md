# 27: Leerer Hinweiskasten bei Konflikt an einem anderen Ticket

**What to build:** Steht ein Konflikt an einem anderen Ticket offen und gibt es keine Meldung, zeigen die Ticket-Details einen leeren Hinweiskasten.

**Type:** bug

**Status:** needs-triage

## Was passiert

Steht ein Konflikt an einem anderen Ticket offen und gibt es keine Meldung, zeigen die Ticket-Details einen leeren Hinweiskasten.

## Was passieren sollte

Der Hinweiskasten erscheint nur, wenn er für das offene Ticket etwas zeigt: eine Meldung, die Knöpfe zum Konflikt dieses Tickets oder eine gescheiterte Verknüpfung.

## Schritte zum Nachstellen

1. In Ticket #02 einen Konflikt erzeugen (Datei von außen ändern, dann ein Kriterium anklicken), den Konflikt nicht auflösen.
2. Ticket #03 öffnen.
3. Unter den Reitern steht ein leerer Kasten.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Bedingung in `TicketDetails.vue`: `v-if="workflow.ticketNotice || workflow.conflict"` prüft nicht, ob `workflow.conflict.path` das offene Ticket ist. Gefunden beim Redesign (Commit `6e170d2`), nicht im Fenster nachgestellt.
