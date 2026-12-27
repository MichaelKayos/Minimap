# 09: Verschachtelte Rahmen bearbeiten

**What to build:** Vorhandene Canvas-Gruppen um verschachtelbare Rahmen mit Größenänderung, Ein- und Ausklappen und automatischer Anordnung erweitern.

**Type:** task

**Blocked by:** 03, 08, 19, 21

**Status:** ready-for-agent

Plan: [whiteboard-canvas/spec.md](../spec.md), Entscheidungen 9, 21, 30, 37.

## Abnahmekriterien

- [ ] Ein Rahmen hat eine Titelzeile mit einem zentrierten SVG-Pfeil. Ein- und Ausklappen bleiben bei kleinem Zoom erreichbar. Verbindungspunkte blockieren den Pfeil nicht.
- [ ] Vollständig enthaltene Elemente und Freihandlinien bewegen sich mit dem Rahmen. Verschachtelte Inhalte werden genau einmal verschoben oder skaliert.
- [ ] Reihe, Spalte und Raster ordnen direkte Kinder an und erhalten die Struktur der Unterrahmen.
- [ ] Einklappen verbirgt Inhalte und zugehörige Verbindungen. Aufklappen erhält den vorherigen Zustand der Unterrahmen.
- [ ] Rahmen und Unterrahmen entstehen ohne Pflichtdialog. Beim Entfernen ist „Nur Rahmen entfernen“ vorausgewählt. Löschen mit Inhalt erfordert eine bewusste Auswahl. Rückgängig und Wiederholen stellen den jeweiligen Zustand wieder her.
- [ ] Der Sprung zu einem verdeckten Element öffnet seine übergeordneten Rahmen. Die Minimap folgt dem sichtbaren Zustand.
- [ ] Bei Überlappung zählt der kleinste vollständig umschließende Rahmen, bei Gleichstand der vorderste. Verschachtelte Rahmen haben eine strikt größere Elternfläche. Gleich große Rahmen erzeugen keinen Zyklus.

## Comments

[Fensterrahmen im Clickdummy](../../whiteboards/prototype/bibliothek/clickdummy.html#rahmentypen)

[Beispiel](../../whiteboards/prototype/bibliothek/clickdummy.html#frames) · [Bestehende Gruppengeometrie](../../../src/shared/canvas/geometry.ts) und [Verschieben](../../../src/renderer/src/canvas/drag.ts).

15.12.2026 · Übergabe an den Autopilot. Hierarchie, Klappen und Anordnen.
