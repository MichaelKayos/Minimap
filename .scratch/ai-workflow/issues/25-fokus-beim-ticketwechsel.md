# 25: Fokus springt beim Ticketwechsel nicht auf die Überschrift

**What to build:** Öffnet man in den Ticket-Details ein anderes Ticket, bleibt der Fokus nicht auf dessen Überschrift; `TicketDetails.vue` sucht das `h2` im scrollenden Inhalt (`ref="panel"`), es steht aber in der Kopfzeile.

**Type:** bug

**Status:** needs-triage

## Was passiert

Öffnet man in den Ticket-Details ein anderes Ticket, bleibt der Fokus nicht auf dessen Überschrift; `TicketDetails.vue` sucht das `h2` im scrollenden Inhalt (`ref="panel"`), es steht aber in der Kopfzeile.

## Was passieren sollte

Nach dem Wechsel liegt der Fokus auf der Überschrift des neuen Tickets (`h2` mit `tabindex="-1"`), damit Tastatur und Screenreader beim neuen Ticket weitermachen. Das Zurückrollen an den Anfang bleibt.

## Schritte zum Nachstellen

1. Ein Feature öffnen und Ticket #02 in den Details öffnen.
2. Per Tastatur eine andere Karte auf dem Board wählen und mit Enter öffnen.
3. `document.activeElement` ist nicht das `h2` der Details.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gefunden beim Redesign der Ticket-Details (Commit `6e170d2`, 7. Dezember 2026), dort bewusst nicht behoben, weil es Verhalten ist. Stelle: `panel.value?.querySelector('h2')` in `TicketDetails.vue`; das `h2` liegt im `aside`, nicht in `.panel-body`.
