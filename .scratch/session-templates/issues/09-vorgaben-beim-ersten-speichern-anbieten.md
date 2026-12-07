# 09: Vorgaben beim ersten eigenen Speichern anbieten

**What to build:** Wird die erste eigene Vorlage gespeichert, solange es noch keine Datei-Vorlagen gibt, bietet Minimap an, die eingebauten Vorgaben gleich mit als Dateien anzulegen, damit an keinem Einstieg Vorlagen verschwinden.

**Type:** task

**Blocked by:** 07, 08

**Status:** needs-triage

## Abnahmekriterien

- [ ] Gibt es weder Repo- noch lokale Vorlagen, fragt „Vorlage speichern“ im Reiter „Vorlagen“ vor dem Schreiben, ob die Vorgaben mit angelegt werden sollen, am selben Ort wie die neue Vorlage; die Frage nennt, welche Einstiege sonst ihre Vorgaben verlieren.
- [ ] „Ja“ legt die Vorgaben über `seedBuiltinTemplates` an (überschreibt nichts; eine Vorgabe mit derselben ID wie die neue Vorlage wird übersprungen) und speichert die neue Vorlage; „Nein“ speichert nur die neue Vorlage; „Abbrechen“ speichert nichts.
- [ ] Wird eine Vorgabe bearbeitet und gespeichert (sie wird dadurch zur Datei), gilt dieselbe Frage.
- [ ] Gibt es schon Datei-Vorlagen, erscheint die Frage nicht.
- [ ] Unit-Tests für Bedingung und Ablauf; ein e2e-Test für „Ja“.

## Comments

- Wunsch des Nutzers (2026-12-07) nach dem Hinweis aus Ticket 06: Mit der ersten eigenen Vorlage verschwanden die Vorgaben an deren Einstiegen. Gewählt: beim ersten Speichern anbieten, sie mit anzulegen.
