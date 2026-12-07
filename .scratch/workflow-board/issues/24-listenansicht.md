# 24: Listenansicht im Feature

**Früher:** `ai-workflow/24`

**What to build:** Im Board eines Features lassen sich die Tickets statt in Spalten als Liste zeigen. Siehe [Spezifikation](../specs/ai-workflow.md).

**Type:** task

**Blocked by:** 21

**Status:** resolved

## Abnahmekriterien

- [x] **Board | Liste** in der Filterzeile schaltet zwischen Spalten und Liste um.
- [x] Die Liste zeigt je Ticket Nummer, Titel mit Beschreibung, Typ (Bug rot), Spalte mit ihrer Farbe und den Stand mit dem Knopf für die Session wie auf der Karte, in der Reihenfolge der Spalten und darin nach Nummer; Archivierte mit **Archiv zeigen** zuletzt.
- [x] Suche und **Nur offene** wirken auf die Liste wie auf das Board; ein Klick auf den Titel öffnet die Details, das geöffnete Ticket ist hervorgehoben.
- [x] Die Wahl wird als `workflowLayout` in `settings.json` gemerkt und gilt für alle Boards und Fenster.
- [x] Im schmalen Fenster läuft die Seite nicht seitlich über; die Liste rollt in sich.

## Comments

- Stand und Knopf der Karte stecken jetzt in `TicketState.vue`, das Board und Liste teilen. Die Einstellungen „Nur offene“ und Board oder Liste laufen gemeinsam über `workflow.preferences` (`src/main/workflow/preferences.ts`), das frühere `open-only.ts` ist darin aufgegangen.
- Unter 720 px Breite fehlt die Spalte Typ.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake`: Reihenfolge, Suche und „Nur offene“, Öffnen und Hervorheben, `settings.json`, Archivierte zuletzt, Bug-Markierung und kein Überlauf bei 640 px. Nicht unter Windows und macOS geprüft.
