# 23: Bug-Tickets

**Früher:** `ai-workflow/23`

**What to build:** **Neuer Bug** im Board legt ein Ticket vom Typ `bug` mit eigenen Feldern an, und eine Session dazu stellt den Fehler zuerst nach, bevor sie ihn behebt. Siehe [Spezifikation](../specs/ai-workflow.md).

**Type:** task

**Blocked by:** 13, 14

**Status:** resolved

## Abnahmekriterien

- [x] Neben **Neues Ticket** gibt es **Neuer Bug**; im eingestellten Feature ist der Knopf gesperrt.
- [x] Der Dialog fragt Titel, was passiert, was passieren sollte und die Schritte zum Nachstellen ab, ohne Typ-Auswahl; Pflicht sind nur Titel und was passiert, die beiden anderen sind als optional beschriftet. Der Haken für die Session gilt wie bei **Neues Ticket**.
- [x] Das Ticket hat `**Type:** bug`, „Was passiert“ als Beschreibung und die drei Angaben als Abschnitte vor den Abnahmekriterien; leere fallen weg. Zeilen darin, die das Board als Kriterium, Status oder Überschrift lesen würde, sind entschärft.
- [x] Ein neuer Bug bekommt das Kriterium, dass ein Test den Fehler nachstellt und nach der Behebung durchläuft; mit Schritten zum Nachstellen dazu, dass er mit ihnen nicht mehr auftritt.
- [x] Die Karte zeigt den Typ Bug rot mit eigenem Symbol.
- [x] Der Auftrag eines Bugs in der Umsetzung: nachstellen, scheiternder Test, Ursache beheben, Kriterien prüfen. In der Triage gilt wie sonst der Auftrag des Status.
- [x] Im Dialog **Neues Ticket** fehlt der Typ Bug. `docs/agents/issue-tracker.md` beschreibt Typ und Abschnitte.

## Comments

- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (Abschnitte, Entschärfen, Anlegen deutsch und englisch, Auftrag) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` (Dialog, Datei, Karte, gesperrt im eingestellten Feature). Nicht unter Windows und macOS geprüft (siehe 09).
- Screenshots aus dem Dialog fehlen in `docs/screenshots`; README und Screenshots zeigen das Board ohne Bug.
