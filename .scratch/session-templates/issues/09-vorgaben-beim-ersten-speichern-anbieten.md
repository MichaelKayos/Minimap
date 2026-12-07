---
stage: verify
---
# 09: Vorgaben beim ersten eigenen Speichern anbieten

**What to build:** Wird die erste eigene Vorlage gespeichert, solange es noch keine Datei-Vorlagen gibt, bietet Minimap an, die eingebauten Vorgaben gleich mit als Dateien anzulegen, damit an keinem Einstieg Vorlagen verschwinden.

**Type:** task

**Blocked by:** 07, 08

**Status:** claimed

## Abnahmekriterien

- [x] Gibt es weder Repo- noch lokale Vorlagen, fragt „Vorlage speichern“ im Reiter „Vorlagen“ vor dem Schreiben, ob die Vorgaben mit angelegt werden sollen, am selben Ort wie die neue Vorlage; die Frage nennt, welche Einstiege sonst ihre Vorgaben verlieren.
- [x] „Ja“ legt die Vorgaben über `seedBuiltinTemplates` an (überschreibt nichts; eine Vorgabe mit derselben ID wie die neue Vorlage wird übersprungen) und speichert die neue Vorlage; „Nein“ speichert nur die neue Vorlage; „Abbrechen“ speichert nichts.
- [x] Wird eine Vorgabe bearbeitet und gespeichert (sie wird dadurch zur Datei), gilt dieselbe Frage.
- [x] Gibt es schon Datei-Vorlagen, erscheint die Frage nicht.
- [x] Unit-Tests für Bedingung und Ablauf; ein e2e-Test für „Ja“.

## Comments

- Wunsch des Nutzers (2026-12-07) nach dem Hinweis aus Ticket 06: Mit der ersten eigenen Vorlage verschwanden die Vorgaben an deren Einstiegen. Gewählt: beim ersten Speichern anbieten, sie mit anzulegen.
- Umsetzung (2026-12-07): `seedQuestionEntries` und `runSave` in `template-form.ts` (Unit-Tests dort), Frage als Hinweiszeile im Reiter „Vorlagen“ (`ConfigTemplatesTab.vue`) mit „Ja, mit anlegen“ / „Nein, nur diese Vorlage“ / „Abbrechen“. Geprüft: Unit-Tests (Bedingung, Folge), typecheck, lint, npm test; e2e-Test für „Abbrechen“, „Ja“ und „keine Frage mehr danach“ (einzeln mit MINIMAP_E2E_GREP in der Stufe fake gelaufen: bestanden; die ganze Stufe nicht abgewartet).
- Entscheidungen: Gefragt wird nur, wenn die Vorlage Einstiege anbietet, für die es Vorgaben gibt; die Frage nennt genau diese Einstiege. Angebot an keinem Einstieg mit Vorgaben: keine Frage, weil nichts verloren geht. Ablauf: erst die Vorlage schreiben, dann `seedTemplates` am selben Ort; die Vorgabe gleicher ID wird so als „gibt es schon“ übersprungen. Scheitert oder kollidiert die Vorlage (Konflikt, abgelehnt), werden keine Vorgaben angelegt. Scheitert nur das Anlegen der Vorgaben, ist die Vorlage gespeichert, und der Reiter sagt beides.
- Nicht geprüft: „Nein“ nur per Unit-Test (kein e2e); Frage beim Speichern einer bearbeiteten Vorgabe nur per Unit-Test; englische Texte nur über den Wächter gegen feste Texte.
