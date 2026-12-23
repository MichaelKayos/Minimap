# 55: Nachrichten je Gespräch und Empfänger bündeln

**What to build:** Mehrere kurz aufeinander folgende Nachrichten an denselben Agenten lösen einen gemeinsamen Turn aus statt je einen. Dringendes startet sofort.

**Type:** task

**Status:** needs-triage

## Frage für die Triage

Wie lang sind Ruhefenster und Höchstwartezeit? Vorbild: 20 Sekunden Ruhe, höchstens 60 Sekunden oder 20 Nachrichten.

## Abnahmekriterien

- [ ] Nachrichten im selben Gespräch an denselben Empfänger innerhalb des Ruhefensters ergeben einen Turn, spätestens nach der Höchstwartezeit.
- [ ] Dringende Nachrichten starten ohne Wartezeit.
- [ ] Ein Bündel zählt als eine Aktivierung der Kette, und jede Nachricht behält ihren nachvollziehbaren Ausgang.
- [ ] Nach längerer Abwesenheit entsteht je Gespräch ein Turn statt vieler.

## Comments

- 2026-12-22 · Aus der Review der Inbox und dem Abgleich mit [Landline](https://github.com/darkshadoww/landline) (nur dessen Dokumentation ausgewertet, nicht der Code).
