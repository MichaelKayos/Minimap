# 54: Der Abgleich liest das Anspruchsjournal nur einmal

**What to build:** Der Abgleich öffnet und liest das Anspruchsjournal je offener Nachricht erneut. Erst messen, dann je Abgleich einmal lesen und erledigte Merkposten entfernen.

**Type:** task

**Status:** needs-triage

## Ausgangslage

Ziele verfehlt laut [Messung vom 13.12.2026](../research/agent-inbox-v2/39-matrix.md): Erstscan 65,8 s statt 10 s, Nachricht sichtbar nach 1.551 ms statt 500 ms. Dass das Journal die Ursache ist, ist nicht gemessen. `coordinator.acknowledge` hat keinen Aufrufer.

## Abnahmekriterien

- [ ] Eine Messung belegt den Anteil des Journals am Abgleich mit 10.000 Nachrichten vor und nach der Änderung.
- [ ] Ein Abgleich liest das Anspruchsjournal unabhängig von der Zahl offener Nachrichten höchstens konstant oft.
- [ ] Der Checkpoint behält keine Merkposten endgültig abgeschlossener Aufträge, und ein Neustart erzeugt keine zweite Ausführung.

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
