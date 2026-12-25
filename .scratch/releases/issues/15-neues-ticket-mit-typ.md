# 15: „Neues Ticket …“ im Release mit Typ

**What to build:** „Neues Ticket …“ auf einer Bahn fragt den Typ wie das Board, damit auch ein Fehler direkt im Release angelegt werden kann.

Plan: [Releases](../spec.md) · Entscheidungen D17, D26

**Anforderungen:** A11

**Type:** task

**Status:** needs-triage

Der Dialog `NewReleaseTicketDialog.vue` legt heute immer eine Aufgabe an. Die Auswahl des Typs gibt es im Dialog des Boards (`NewTicketDialog.vue`); sie wird mitbenutzt, nicht nachgebaut.

## Abnahmekriterien

- [ ] Der Dialog bietet dieselben Typen wie „Neues Ticket …“ auf dem Board; vorgewählt ist die Aufgabe.
  - Prüfung: standard · Komponententest: Auswahl vorhanden, Vorgabe „Aufgabe“ · manual
- [ ] Ein als Fehler angelegtes Ticket hat die Abschnitte eines Fehler-Tickets und steht nach dem Speichern im Umfang des Releases.
  - Prüfung: standard · Komponententest mit Typ „Fehler“ prüft den Aufruf zum Anlegen und die gesammelte Änderung · manual
- [ ] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte; Status immer auch als Wort.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284 aus den dort genannten Grenzen.
