# 28: Kopfzeile des Boards bricht bei offenem Ticket um

**What to build:** Sind die Ticket-Details offen, rutscht im Board-Kopf **Neues Ticket** bei 1200 px Fensterbreite in eine eigene zweite Zeile, und der Zähler steht unter der Suche.

**Type:** bug

**Status:** needs-triage

## Was passiert

Sind die Ticket-Details offen, rutscht im Board-Kopf **Neues Ticket** bei 1200 px Fensterbreite in eine eigene zweite Zeile, und der Zähler steht unter der Suche.

## Was passieren sollte

Die Aktionen bleiben bei offenem Ticket in einer ruhigen Anordnung: in einer Zeile, oder sie brechen als Gruppe um, nicht ein einzelner Knopf.

## Schritte zum Nachstellen

1. Fenster 1200 × 800, Feature Alpha öffnen.
2. Ticket #02 öffnen.
3. **Bearbeiten**, **Neue Session** und **Neuer Bug** stehen in einer Zeile, **Neues Ticket** allein darunter.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Zu sehen in `docs/screenshots/workflow-ticket.png` vor und nach dem Redesign (`6e170d2`). Die Kopfzeile kommt aus `.workflow-page .actions` in `WorkflowView.vue`.
