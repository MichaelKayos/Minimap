# 29: Grund für gesperrtes Entfernen einer Spalte per Tastatur nicht erreichbar

**Früher:** `ai-workflow/29`

**What to build:** In **Workflow konfigurieren** ist der Knopf zum Entfernen einer Spalte, die nicht entfernt werden darf, ein gesperrter `<button>`; per Tastatur erreicht man ihn nicht und erfährt den Grund aus `removeBlocked` nicht.

**Type:** bug

**Status:** resolved

## Was passiert

In **Workflow konfigurieren** ist der Knopf zum Entfernen einer Spalte, die nicht entfernt werden darf, ein gesperrter `<button>`; per Tastatur erreicht man ihn nicht und erfährt den Grund aus `removeBlocked` nicht.

## Was passieren sollte

Der Grund, warum die Spalte bleiben muss, ist auch per Tastatur und Screenreader erreichbar, etwa über `aria-disabled` mit fokussierbarem Knopf oder einen sichtbaren Hinweis an der Zeile.

## Schritte zum Nachstellen

1. **Workflow konfigurieren** öffnen.
2. Mit Tab durch die Zeile der Spalte „Geschlossen“ gehen.
3. Der Knopf zum Entfernen wird übersprungen; der Grund steht nur im Tooltip.

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [x] Mit den Schritten zum Nachstellen tritt der Fehler nicht mehr auf.

## Comments

- Gefunden beim Redesign des Dialogs (Commit `6e170d2`), dort nicht geändert, weil es Verhalten ist.
- Behoben (7. Dezember 2026): Der Knopf zum Entfernen ist nur noch `aria-disabled` und per Tab erreichbar; sein Name nennt den Grund („Geschlossen bleibt: Hier stehen die geschlossenen Tickets.“), und die Zeile zeigt ihn sichtbar mit Schloss („Abschlussspalte“, „hat Tickets“, „mindestens zwei Spalten“). Der Unit-Test `src/renderer/src/components/workflow/config-form.test.ts` prüft die Gründe; die Fokussierbarkeit braucht einen E2E-Schritt: Workflow konfigurieren öffnen, in der Zeile „Geschlossen“ den Knopf `button.remove` fokussieren, `aria-disabled="true"` und `aria-label` mit „bleibt“ erwarten, Klick lässt die Spalte stehen. Noch nicht im Fenster geprüft.
- Behoben in der UI/UX-Runde vom 7. Dezember 2026; der E2E-Fall `Workflow-Board (workflow-board/09)` stellt die Schritte nach und läuft durch. Geprüft unter Linux (7. Dezember 2026): Typecheck, Lint, Unit-Tests, E2E `Workflow-Board (workflow-board/09)` in der Stufe `fake` und Screenshots aller Zustände vor und nach der Überarbeitung. Nicht unter macOS und Windows geprüft.
