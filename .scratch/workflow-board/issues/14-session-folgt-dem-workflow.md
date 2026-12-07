# 14: Session zum Ticket folgt dem Workflow

**Früher:** `ai-workflow/14`

**What to build:** Ob nach **Ticket anlegen** eine Session startet, entscheidet ein Haken im Dialog; die Einstellung aus Ticket 13 ist nur seine Vorgabe. Die erste Nachricht einer Session aus einem Ticket richtet sich zuerst nach dem Status (docs/agents/triage-labels.md), dann nach dem Typ: Ein Ticket in der Triage wird geklärt, nicht umgesetzt. Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 13

**Status:** resolved

## Abnahmekriterien

- [x] Der Dialog „Neues Ticket“ hat einen Haken „Danach gleich eine Session am Ticket starten“, vorbelegt mit der Einstellung. Abgewählt entsteht nur die Datei, angehakt startet die Session auch bei ausgeschalteter Einstellung.
- [x] Bei `needs-triage` verlangt die erste Nachricht Triage nach triage-labels.md mit Rückfragen und einem neuen Status, ausdrücklich ohne Umsetzung.
- [x] Bei `needs-info` fragt die Session nach den fehlenden Angaben und triagiert danach neu; bei `ready-for-human` unterstützt sie nur, ohne selbst umzusetzen.
- [x] Erst `ready-for-agent`, `claimed` oder ein Ticket ohne Status bekommt den Auftrag seines Typs (etwa „Setze das Ticket um“).
- [x] Ein Ticket in `needs-triage`, `needs-info` oder `ready-for-human` wechselt beim Session-Start nicht in die Zielspalte, weder beim direkten Start noch im Dialog „Neue Session“.

## Comments

- Anlass: Ein neues Ticket (`needs-triage`) bekam „Implement the ticket“ und landete in „Bauen“. Das übersprang die Triage.
- Eigene Vorlagen behalten ihren Text; geändert hat sich nur, womit `{{auftrag}}`/`{{task}}` gefüllt wird.
- Die Session zum neuen Feature (Ticket 11) ist unverändert: Sie arbeitet ausdrücklich am Ticket „Erstes Konzept“ und verschiebt es weiter in die Zielspalte.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
