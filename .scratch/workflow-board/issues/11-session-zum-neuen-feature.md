# 11: Neues Feature mit Ticket „Erstes Konzept“ und Session starten

**Früher:** `ai-workflow/11`

**What to build:** Nach **Feature anlegen** entstehen Ordner, `spec.md`, `issues/` und das Ticket „Erstes Konzept“. Danach startet ohne weiteren Dialog eine Session an diesem Ticket, die den Nutzer nach dem Feature fragt. Unter **Workflow konfigurieren** lässt sich das je Umgebung abschalten und die erste Nachricht anpassen. Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 04, 05, 08

**Status:** resolved

## Abnahmekriterien

- [x] Mit eingeschalteter Einstellung legt **Feature anlegen** zuerst Ordner, `spec.md`, `issues/` und `01-erstes-konzept.md` an (Typ `grilling`, Status `needs-triage`, Kriterien zu Spezifikation, offenen Fragen und ersten Tickets) und startet dann eine Session.
- [x] Die Session hängt nach dem Start am Ticket „Erstes Konzept“, das in die Zielspalte für Session-Starts wechselt. Kopfzeile und Ticket führen zueinander.
- [x] Die erste Nachricht kommt aus einer eigenen Vorlage mit den Platzhaltern `{{name}}`, `{{ordner}}`, `{{spezifikation}}`, `{{beschreibung}}` und `{{ticket}}` (englisch `{{folder}}`, `{{spec}}`, `{{description}}`). Sie ist unter **Workflow konfigurieren** editierbar.
- [x] Ist die Einstellung aus, entstehen nur Ordner und Dateien, ohne Ticket und ohne Session. Der Dialog sagt vorher, was passiert.
- [x] Beim Ergänzen eines Teilzustands entsteht kein zweites Ticket „Erstes Konzept“. Scheitert der Start der Session, bleibt das Feature angelegt, und ein Hinweis nennt den Grund.
- [x] Gespeicherte Einstellungen von vorher bekommen Einstellung und Vorlage aus der Vorgabe.

## Comments

- Gestartet wird im Ordner der Umgebung, weil die Pfade der Vorlage relativ zu ihm sind. Model, Effort und Berechtigungen sind die gemerkten aus „Neue Session“. Weil die App die Wahl bei jedem Start merkt, gilt danach auch der Ordner der Umgebung als gemerkter Startordner.
- Titel, Auftrag und Kriterien des Tickets folgen der Sprache der Oberfläche beim Anlegen (`firstTickets` in `src/shared/workflow/prompt.ts`). Sie sind Text der Datei, nicht der Oberfläche.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
