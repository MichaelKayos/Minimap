---
description: "Welche Startoptionen bietet der Dialog Neue Session, was merkt sich die App pro Umgebung, und wie startet eine neue Session?"
---

# 04: Dialog „Neue Session“

**Früher:** `session-app/08`

Map: [Session-App](../specs/session-app-map.md)

**Type:** grilling

**Status:** resolved

## Question

Was wählt man im Dialog „Neue Session“ vorab, und was passiert erst im Terminal? Seit [Technik festlegen](../../architecture/issues/01-technik-festlegen.md) ist klar: Die App startet das normale `claude` in der Login-Shell, der Dialog setzt also nur Startoptionen.

Zu klären:
- Welche Optionen bietet der Dialog an (Model, Agent-Definition, Berechtigungsmodus, Unterordner als Startordner, erste Nachricht)? Welche bleiben dem Terminal überlassen?
- Merkt sich die App die letzten Werte pro Umgebung?
- Gibt es einen Schnellstart ohne Dialog?
- Wo im Fenster-Layout sitzt der Knopf, und wo erscheint die neue Kachel?
- Startet die App neue Sessions mit `--bg` und hängt sich per `claude attach` an? Dann verhalten sich „Schließen“ und „Beenden“ genauso wie bei übernommenen Sessions (siehe [Regeln für fremde, laufende Sessions](03-uebernahme-regeln.md)).

## Answer

- **Startart:** Die App startet jede neue Session mit `claude --bg` (plus gewählte Schalter), liest die ausgegebene ID und hängt sich mit `claude attach <id>` an. „Schließen“ und „Beenden“ verhalten sich damit wie bei übernommenen Sessions ([Regeln für fremde, laufende Sessions](03-uebernahme-regeln.md)). Bewusst in Kauf genommen: Geschlossene Sessions arbeiten unbeaufsichtigt weiter, und der Hintergrund-Dienst stoppt untätige Sessions nach etwa einer Stunde.
- **Felder im Dialog:**
  1. Startordner: Suchfeld über die Ordner der Umgebung (wie Cmd+P, nur Ordner). Ordner außerhalb der Umgebung sind nicht wählbar.
  2. Model: nur die Aliase `fable`, `opus`, `sonnet`, `haiku` (`--model`).
  3. Effort: `low`, `medium`, `high`, `xhigh`, `max` (`--effort`).
  4. Berechtigungsmodus: alle sechs (`manual`, `acceptEdits`, `plan`, `auto`, `dontAsk`, `bypassPermissions`). `bypassPermissions` steht unten, rot markiert.
  5. Name, optional (`-n`).
  6. Erste Nachricht, optional, mehrzeilig (`[prompt]`).
  - `--agent` bietet der Dialog nicht an; das bleibt dem Terminal überlassen.
- **Standardwert:** Model, Effort und Berechtigungsmodus beginnen mit dem Eintrag „Standard“. Findet die App in den Claude-Einstellungen (Firma, Benutzer, Projekt, lokal, Umgebungsvariablen) einen Wert, zeigt sie „Standard (Wert)“, sonst nur „Standard“. Bei „Standard“ setzt die App **keinen** Schalter; eine falsch gelesene Einstellung verfälscht also nur die Anzeige. Das tatsächlich laufende Model zeigt die Kachel aus dem Transkript.
- **Merken pro Umgebung:** Model, Effort, Berechtigungsmodus und Startordner. Ausnahme: `bypassPermissions` wird nie gemerkt. Name und erste Nachricht sind jedes Mal leer. Bei der ersten Session einer Umgebung steht überall „Standard“.
- **Schnellstart:** Klick auf „＋ Neue Session“ oder Cmd+N startet sofort mit den gemerkten Werten. Alt+Klick oder Cmd+Shift+N öffnet den Dialog.
- **Dialog:** erscheint als Fenster über dem Raster. Cmd+Enter startet, Esc bricht ab.
- **Neue Kachel:** keine Sonderstelle, normale Status-Reihenfolge. Die Session öffnet sich sofort im Vollbild (wie im [Fenster-Layout](../../app-rahmen/issues/01-fenster-layout.md)).
- **App beenden (Cmd+Q):** Rückfrage nur, wenn mindestens eine Session *läuft*: „N Sessions laufen weiter im Hintergrund. [Weiterlaufen lassen] [Alle beenden] [Abbrechen]“. Sonst beendet sich die App ohne Rückfrage, die Sessions bleiben im Hintergrund.
- **Fehler beim Start** (Dienst läuft nicht, `claude` nicht gefunden): Das Vollbild öffnet sich trotzdem, mit der Fehlermeldung im Terminal und dem Knopf „Erneut versuchen“. Es entsteht keine Kachel.
- **Prüfpunkte für die Spezifikation:**
  - Verhält sich das Terminal über `claude attach` in jeder Hinsicht wie ein direktes `claude` (Scrollen, Größenänderung)?
  - Wie heißen die Einstellungs-Schlüssel für Model, Effort und Berechtigungsmodus genau, und in welcher Reihenfolge gelten die Quellen?
