# 20: Planungsfläche auf einem Touch-Gerät prüfen

**What to build:** Die Planungsfläche auf einem echten Touch-Gerät durchgehen: einplanen über „⋯“, umplanen, speichern.

Plan: [Releases](../spec.md) · Entscheidungen D14, D15, D16

**Anforderungen:** A2, A3

**Type:** review

**Status:** ready-for-human — braucht ein Gerät mit Touch

In PR 284 war Touch nur über CDP nachgestellt: „⋯“ ist ohne Hover sichtbar und plant ein; langes Drücken und Ziehen löste kein `dragstart` aus (`pointercancel`). Ob Ziehen mit dem Finger gehen soll, ist nicht entschieden; Ticket 07 verlangt für Touch nur den Weg über das Menü.

## Abnahmekriterien

- [ ] Auf einem Touch-Gerät lässt sich eine Karte über „⋯“ einplanen, in ein anderes Release verschieben und zurück in den Backlog nehmen.
  - Prüfung: critical · von einem Menschen am Gerät geprüft, Gerät und Datum unter `## Comments` · manual
- [ ] Was beim Ziehen mit dem Finger geschieht, ist beschrieben; ist es ein Fehler, gibt es dazu ein Ticket.
  - Prüfung: standard · Befund unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.
