# 03: Feature-Übersicht, Board und Ticket-Details anzeigen

**Früher:** `ai-workflow/03`

**What to build:** Neben dem Session-Raster gibt es den Einstieg **Features**. Eine Zeile öffnet das zugehörige Board. Die Bedienung folgt dem [Clickdummy](../prototype/ai-workflow/clickdummy.html) und der [Spezifikation](../specs/ai-workflow.md).

**Blocked by:** 02

**Status:** resolved

## Abnahmekriterien

- [x] Die Feature-Liste zeigt Pfad und Zähler und nutzt die verfügbare Breite neben dem Explorer. Lange Titel und schmale Fenster verursachen keinen horizontalen Überlauf.
- [x] Ein Feature öffnet nur seine eigenen Karten. Suche und Filter für offene Tickets lassen sich mit Tastatur und Maus bedienen. Blockaden zeigen die zugehörigen Ticketnummern.
- [x] Ticket-Details mit **Übersicht** und **Markdown** öffnen neben dem bedienbaren Explorer. Der Rückweg zur Übersicht und zum Session-Raster ist erreichbar.
- [x] Vorhandene Explorer-, Datei- und Session-Ansichten bleiben über ihre normalen Wege erreichbar. Neue Oberflächentexte liegen in beiden Sprachkatalogen.

## Comments

- Schmales Fenster: Die E2E prüft bei 640 px Breite mit offenem Ticket und einem langen Titel samt langem Wort, dass weder Seite noch Board seitlich überlaufen. Unter 760 px Breite legt sich das Ticket über das Board, statt daneben zu stehen.
- Tastatur: Die E2E prüft Suche und Filter („Tab“ von der Suche zum Filter, Leertaste schaltet). Für Mausbedienung gibt es eigene Schritte.
- Geprüft unter Linux: Typecheck, Lint, Unit-Tests (`src/shared/workflow/*.test.ts`, `src/main/workflow/workflow.test.ts`) und E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` mit nachgebautem `claude`. Nicht unter Windows und macOS geprüft (siehe 09).
