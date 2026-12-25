# 15: „Neues Ticket …“ im Release mit Beschreibung

**What to build:** „Neues Ticket …“ auf einer Bahn nimmt wie der Dialog des Boards eine Beschreibung auf, bei einem Fehler auch „Was passiert“, „Was passieren sollte“ und die Schritte.

Plan: [Releases](../spec.md) · Entscheidungen D17, D26

**Anforderungen:** A11

**Type:** task

**Status:** needs-triage

Der Dialog `NewReleaseTicketDialog.vue` fragt heute Titel, Typ (`NewTicketType.vue`) und Feature; Beschreibung, `actual`, `expected` und `steps` gibt er leer weiter. Ein dort angelegter Fehler hat deshalb keinen Abschnitt „Was passiert“, den `docs/agents/issue-tracker.md` für Fehler-Tickets verlangt. Die Felder gibt es im Dialog des Boards (`NewTicketDialog.vue`); sie werden mitbenutzt, nicht nachgebaut.

## Abnahmekriterien

- [ ] Der Dialog hat das Feld für die Beschreibung; beim Typ „Fehler“ die drei Felder eines Fehlers wie auf dem Board.
  - Prüfung: standard · Komponententest je Typ: Felder vorhanden, Werte gehen in den Aufruf zum Anlegen · manual
- [ ] Ein als Fehler angelegtes Ticket hat den Abschnitt „Was passiert“ und steht nach dem Speichern im Umfang des Releases.
  - Prüfung: standard · Komponententest mit Typ „Fehler“ prüft den Aufruf und die gesammelte Änderung · manual
- [ ] Der Dialog bleibt bei 560 px Breite des Feldes bedienbar; nichts wird abgeschnitten.
  - Prüfung: review · Bild des Dialogs bei 1280 und 1030 px Fensterbreite · manual
- [ ] Texte nur aus dem Katalog `src/shared/i18n/de/` und `src/shared/i18n/en/`, keine Erklärtexte.
  - Prüfung: standard · Katalogtests bestehen, beide Sprachen ohne Lücke · manual
- [ ] `npm run check:fast`, `npm run quality:change` und die CI des Pull Requests sind grün.
  - Prüfung: standard · grüner CI-Lauf des Commits unter `## Comments` · manual

## Comments

- 2026-12-25 · Angelegt nach dem Merge von PR 284. Der Typ lässt sich im Dialog schon wählen; am Code geprüft.
