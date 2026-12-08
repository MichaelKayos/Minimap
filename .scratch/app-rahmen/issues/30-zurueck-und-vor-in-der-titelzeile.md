---
references:
  - .scratch/app-rahmen/prototype/fensterrahmen/index.html
  - .scratch/app-rahmen/specs/fensterrahmen.md
---

# 30: Zurück und Vor in der Titelzeile

**What to build:** Zwei Knöpfe Zurück und Vor in der Titelzeile einer Umgebung wechseln zwischen den zuletzt gezeigten Ansichten des Fensters, wie in einem Browser.

**Type:** task

**Blocked by:** 28

**Status:** ready-for-agent

## Was gebaut wird

- Ein Verlauf der Ansichten je Fenster, als eigenes Modul mit reiner Logik (testbar ohne Oberfläche): Session-Raster, eine Session im Vollbild, geteilte Ansicht, Features/Board eines Features, Archiv, Beendete, Vorschau einer Datei. Heute stecken diese Zustände verteilt in `EnvironmentView.vue` (`list`, `workflow.view`, Terminals, Vorschau); der Verlauf merkt sie sich als Einträge und stellt sie wieder her.
- Zurück und Vor stehen in der Titelzeile rechts neben dem Knopf der Seitenleiste. Sie sind aus, wenn es nichts gibt. Ein neuer Wechsel verwirft das „Vor“.
- Einträge, die es nicht mehr gibt (Session gelöscht, Datei weg), werden übersprungen.
- „Zurück zu den Sessions“ (Ctrl+Shift+G) und der Zurück-Knopf über einer Session bleiben, wie sie sind, und zählen als Wechsel.
- Kürzel: Alt+← und Alt+→ (wie im Browser), sofern sie nicht mit dem Terminal kollidieren; das prüft die Umsetzung und hält es unter Comments fest. Dazu die Maustasten Zurück/Vor.

## Abnahmekriterien

- [ ] Unit-Tests des Verlaufs: Wechsel, Zurück, Vor, Verwerfen von „Vor“, Überspringen verschwundener Einträge, Höchstzahl an Einträgen.
- [ ] Zurück und Vor in der Titelzeile, aus, wenn es nichts gibt; Tooltip mit Kürzel.
- [ ] Raster → Session → Board → Zurück → Zurück landet wieder im Raster; Vor wieder in der Session (E2E).
- [ ] Maustasten Zurück/Vor wirken wie die Knöpfe.
- [ ] Texte in `de` und `en`; `npm run check` grün.

## Comments
