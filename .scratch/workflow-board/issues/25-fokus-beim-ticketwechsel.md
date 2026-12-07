# 25: Fokus springt beim Ticketwechsel nicht auf die Überschrift

**Früher:** `ai-workflow/25`

**What to build:** Öffnet man in den Ticket-Details ein anderes Ticket, bleibt der Fokus nicht auf dessen Überschrift; `TicketDetails.vue` sucht das `h2` im scrollenden Inhalt (`ref="panel"`), es steht aber in der Kopfzeile.

**Type:** bug

**Status:** resolved

## Was passiert

Öffnet man in den Ticket-Details ein anderes Ticket, bleibt der Fokus nicht auf dessen Überschrift; `TicketDetails.vue` sucht das `h2` im scrollenden Inhalt (`ref="panel"`), es steht aber in der Kopfzeile.

## Was passieren sollte

Nach dem Wechsel liegt der Fokus auf der Überschrift des neuen Tickets (`h2` mit `tabindex="-1"`), damit Tastatur und Screenreader beim neuen Ticket weitermachen. Das Zurückrollen an den Anfang bleibt.

## Schritte zum Nachstellen

1. Ein Feature öffnen und Ticket #02 in den Details öffnen.
2. Per Tastatur eine andere Karte auf dem Board wählen und mit Enter öffnen.
3. `document.activeElement` ist nicht das `h2` der Details.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [x] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gefunden beim Redesign der Ticket-Details (Commit `6e170d2`, 7. Dezember 2026), dort bewusst nicht behoben, weil es Verhalten ist. Stelle: `panel.value?.querySelector('h2')` in `TicketDetails.vue`; das `h2` liegt im `aside`, nicht in `.panel-body`.
- Behoben in `TicketDetails.vue`: Der Fokus geht über ein Template-Ref direkt auf das `h2` im Kopf (`heading.value.focus`), das Zurückrollen bleibt am Inhalt. Kein Komponententest möglich (keine DOM-Testumgebung im Projekt). Ein E2E-Schritt deckt es ab: Ticket #02 öffnen, per Tastatur Karte #03 öffnen, dann `document.activeElement` ist `aside.ticket-details h2`. Nicht im Fenster geprüft.
- Behoben in der UI/UX-Runde vom 7. Dezember 2026; der E2E-Fall `Workflow-Board (workflow-board/09)` stellt die Schritte nach und läuft durch. Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
