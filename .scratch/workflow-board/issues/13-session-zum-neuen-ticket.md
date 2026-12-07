# 13: Neues Ticket mit Session starten

**Früher:** `ai-workflow/13`

**What to build:** Nach **Ticket anlegen** startet ohne weiteren Dialog eine Session am neuen Ticket, wie bei einem neuen Feature (Ticket 11). Unter **Workflow konfigurieren** lässt sich das je Umgebung abschalten. Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 06, 08, 11

**Status:** resolved

## Abnahmekriterien

- [x] Mit eingeschalteter Einstellung entsteht zuerst die Ticketdatei, dann startet eine Session mit Name und erster Nachricht aus der Vorlage für Tickets.
- [x] Nach dem Start hängt die Session am Ticket, das in die Zielspalte für Session-Starts wechselt. Ein abgelehnter Start hinterlässt keine Session-ID.
- [x] Ist die Einstellung aus, entsteht nur die Datei, und das Ticket öffnet sich wie bisher. Der Dialog sagt vorher, was passiert.
- [x] Scheitert der Start, bleibt das Ticket angelegt, und ein Hinweis nennt den Grund. Gespeicherte Einstellungen von vorher gelten als eingeschaltet.
- [x] Gelingt eine wiederholte Verknüpfung, verschwindet der Hinweis auf die gescheiterte.

## Comments

- Wie bei Ticket 11: Gestartet wird im Ordner der Umgebung mit Model, Effort und Berechtigungen aus „Neue Session“. Danach gilt der Ordner der Umgebung als gemerkter Startordner.
- Später geändert (Ticket 14): Ob die Session startet, entscheidet ein Haken im Dialog mit der Einstellung als Vorgabe. Ein neues Ticket steht in der Triage und wechselt darum nicht mehr in die Zielspalte.
- „Session starten“ im Ticket öffnet weiter den Dialog mit allen Optionen.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
