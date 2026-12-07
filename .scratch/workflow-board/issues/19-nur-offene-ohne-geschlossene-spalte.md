# 19: „Nur offene“ ohne geschlossene Spalte

**Früher:** `ai-workflow/19`

**What to build:** Mit **Nur offene** verschwindet im Board die geschlossene Spalte, und der Zähler „x von n Tickets“ sagt, wie viele geschlossene ausgeblendet sind. Siehe [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 03

**Status:** resolved

## Abnahmekriterien

- [x] Mit **Nur offene** ist die Spalte, der `resolved` zugeordnet ist, nicht zu sehen. Ohne den Haken ist sie wieder da.
- [x] Stehen durch die Zuordnung offene Tickets in dieser Spalte, bleibt sie sichtbar: Nichts Offenes wird ausgeblendet.
- [x] Der Zähler lautet dann etwa „2 von 3 Tickets · 1 geschlossen ausgeblendet“; ohne ausgeblendete Geschlossene bleibt er „x von n Tickets“.

## Comments

- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake`, mit Maus und Tastatur. Nicht unter Windows und macOS geprüft (siehe 09).
