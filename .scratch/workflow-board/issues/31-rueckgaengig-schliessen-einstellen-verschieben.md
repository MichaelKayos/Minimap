# 31: Schließen, Einstellen und Verschieben rückgängig

**Früher:** `ai-workflow/31`

**What to build:** Ein geschlossenes Ticket lässt sich wieder öffnen, ein eingestelltes Feature samt Tickets wiederbeleben und ein Verschieben im Board rückgängig machen.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Schließen merkt den vorigen Status (wie `archived_from`); geschlossene Tickets bieten „Wieder öffnen“, das ihn zurückholt.
- [x] Einstellen merkt je Ticket den vorigen Status; Wiederbeleben bietet an, diese Tickets zurückzusetzen (vorausgewählt).
- [x] Nach dem Verschieben zeigt der Hinweis „Rückgängig“, das die Karte in die vorige Spalte zurücksetzt.
- [x] Scheitern Einstellen oder Wiederbeleben, steht die Meldung im Dialog selbst; der Dialog sagt ehrlich, was Wiederbeleben zurückholt.
- [x] `issue-tracker.md` und `triage-labels.md` beschreiben die neuen Felder.

## Comments

- Aus der UI/UX-Prüfung vom 6. Dezember 2026 (Impeccable `critique`, fünf Berichte für Übersicht, Board, Details, Dialoge und Abläufe).
- Grundlage (7. Dezember 2026): Schließen merkt den Status in `resolved_from`, die Änderung `reopen` (Store `reopenTicket`) holt ihn zurück, ohne Erinnerung `needs-triage`. Einstellen merkt je Ticket `sunset_from`; Wiederbeleben mit `restoreTickets` setzt die noch verworfenen Tickets zurück (Store `revive`, `restorableOf`). `setSunset` gibt `{ ok, message }` zurück, damit der Dialog Fehler selbst zeigt. Verschieben merkt die vorige Spalte, der Hinweis trägt die Aktion „Rückgängig“ (`undoMove`). Die Knöpfe und Dialogtexte in der Oberfläche fehlen noch.
- Dialoge (7. Dezember 2026): „Feature bearbeiten“ eines eingestellten Features zeigt Zustand und Grund, den Haken „N Tickets, die beim Einstellen wontfix wurden, wieder öffnen“ (vorausgewählt, Zahl aus `restorableOf`) und „Wiederbeleben“ (`workflow.revive`). „Feature einstellen“ nennt zuerst die betroffenen Tickets (`#NN` und Titel, höchstens fünf, dann „+N weitere“) und sagt, dass Wiederbeleben sie wieder öffnen kann, solange sie wontfix sind. Fehler beider Wege stehen im Dialog (`role="alert"`) mit „Erneut versuchen“; Abbrechen beim Einstellen führt zurück zu „Feature bearbeiten“. Nicht im Fenster geprüft. Der E2E-Schritt „Wiederbeleben“ erwartet noch, dass 02 wontfix bleibt; mit dem vorausgewählten Haken wird es wieder geöffnet.
- Ticket-Details (UI/UX-Runde): Geschlossene Tickets zeigen „Wieder öffnen“ in der Fußzeile mit dem gemerkten Status als Hinweis (`reopenTicket`); „Ticket schließen …“ fragt im App-Dialog nach und schließt über `resolveTicket`, dessen Hinweis „Wieder öffnen“ anbietet. Nicht im Fenster geprüft.
- Board (UI/UX-Runde): Der Board-Hinweis zeigt „Rückgängig“ nach Ziehen, Alt+←/→ und der Spaltenauswahl der Liste. Der eingestellte Board-Hinweis bietet „Wiederbeleben“ mit vorausgewähltem Zurücksetzen der Tickets und zeigt Fehler darin selbst.
- Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
