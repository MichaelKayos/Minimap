# 39: Neuer Bug: Session nach letzter Wahl, ohne Sprung ins Vollbild

**Früher:** `ai-workflow/39`

**What to build:** Das Häkchen „Danach gleich eine Session starten“ merkt sich die letzte Wahl, getrennt für Ticket und Bug; eine so gestartete Session holt dich nicht ins Vollbild, du bleibst im Board.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Das Häkchen in „Neues Ticket“ und „Neuer Bug“ startet mit der zuletzt gewählten Einstellung des jeweiligen Dialogs; ohne frühere Wahl gilt die Vorgabe aus der Konfiguration. Die Wahl ist in `settings.json` gemerkt und gilt für alle Fenster.
- [x] Startet der Dialog eine Session, bleibt das Board sichtbar; die Karte zeigt, dass die Session startet, und danach ihren Status mit „Öffnen“.
- [x] Scheitert der Start, steht der Grund am Ticket mit „Erneut starten“.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 zurückgestellt.
- Entschieden mit dem Nutzer: letzte Wahl merken (empfohlen). (7. Dezember 2026)
- Grundlage (7. Dezember 2026): Die letzte Wahl steht in `settings.json` (`workflowTicketSession`, `workflowBugSession`) und gilt für alle Fenster (`workflow.sessionDefault(kind)`, `rememberSessionChoice(kind, value)`, ohne Wahl die Konfiguration `ticketSession`). `openCreated(…, start)` startet jetzt über `terminals.startInBackground`: Das Board bleibt, `workflow.isStarting(path)` gilt bis zur Verknüpfung; scheitert der Start, steht der Grund am Ticket mit „Erneut starten“ (Aktion `restart`). Verlangt Claude Code eine Bestätigung, kommt der Start doch ins Vollbild, weil es dort fragt. Offen: Häkchen im Dialog mit der gemerkten Wahl und „Session startet …“ auf der Karte.
- Oberfläche (7. Dezember 2026): Das Häkchen in `NewTicketDialog.vue` startet mit `workflow.sessionDefault('ticket' | 'bug')`; beim Anlegen merkt `rememberSessionChoice` die Wahl. Der Hinweis „Screenshot? Nach dem Anlegen in die Session einfügen.“ ist weg (Bilder gehen jetzt direkt, workflow-board/42), der Hinweis nennt die Spalte von needs-triage (`inboxColumn`). `TicketState.vue` zeigt bei `isStarting` statt des Starts leise „Session startet …“, danach den Status der Session mit „Öffnen“. Das Board rollt das geöffnete Ticket ins Bild (`WorkflowBoard.vue`). Fehler mit „Erneut starten“ zeigen Board und Details über die gemeinsame Aktion der Hinweise. Noch nicht im Fenster geprüft; E2E (Start aus „Neues Ticket“ erwartet bisher das Vollbild) steht aus.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests und E2E in der Stufe `fake` (ganze Stufe: alle Fälle außer den bekannten Linux-Ausfällen), Screenshots angesehen. Nicht unter macOS und Windows geprüft. „Erneut starten“ nach gescheitertem Start ist nur im Store geprüft, nicht im E2E (der Fake kann einen Hintergrund-Start nicht ohne Vertrauensfrage scheitern lassen).
- Abgelöst (9. Dezember 2026): Kriterium 2 („Board bleibt sichtbar“, „Session startet …“) und 3 („Erneut starten“ am Ticket) gelten nicht mehr. Auf Wunsch des Nutzers führt der Start nach dem Anlegen jetzt direkt in die Session im Vollbild, siehe 53. Das Merken der Wahl (Kriterium 1) bleibt.
