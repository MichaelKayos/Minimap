---
stage: verify
---

# 22: Gemischte Sessions organisieren und beobachten

**What to build:** Anbieterhinweise, Filter, Gruppierung, Sitzungsdetails und Beobachtung in vorhandene Ansichten integrieren.

**Type:** task

**Blocked by:** 17, 20

**Status:** ready-for-agent

[Grundlage](../specs/bedienung.md) · [Lieferplan](../specs/lieferplan.md) · Codex-Terminal und Alltag

## Abnahmekriterien

- [x] Raster, Baum, Archiv, Auswahl und Work-Reiter zeigen dieselbe Identität und ein Statuswort. Alte Gruppierung bleibt Standard.
- [x] Zweites Fenster fokussiert den Besitzer oder beobachtet lesend. Angeforderte und bestätigte Werte bleiben unterscheidbar.
- [x] Terminal und Chat benutzen LayoutPane und SplitDivider. Die Felder schließen ohne Abstand aneinander an und haben keine abgerundeten Ecken. Die aktive Markierung ändert die Feldgröße nicht (Q135).

## Comments

12. Dezember 2026 · `npm run check` auf 7bec64f1e scheiterte bei fünf SessionTreeParts-Fällen („getActivePinia() was called but there was no active Pinia“) und der Ausgabe von EnvironmentView, SessionTile und SessionHeader (zusätzliches „quick-choices“, fehlendes „empty status-word“). 84ffa3e91 entkoppelt die Zeile vom Shell-Store. 27bcddf3a trennt fehlenden Status und nicht erreichbare Quelle. 29 Baumtests und 25 gezielte Nachtests grün.

12. Dezember 2026 · Zweiter gemeinsamer Lauf `npm run check`, Schritt lint vor e5a4b4ac2

```text
src/renderer/src/components/sessions/SessionTreeRow.vue:55:24: error vue(return-in-computed-property): Expected to return a value in computed property. help: All code paths inside a computed getter must return a value.
```

Nachlauf der Typprüfung und Lint erfolgreich. 4ee391449 hält den Chatkopf bei schmalen Feldern auf 62 px. Chromium hat den geteilten Workspace nach dem Neuladen bei 1280 und 1030 px wiederhergestellt.

12. Dezember 2026 · Welle 8, 3a8a41bcb, bfdf0d0c7 und 32494205f. 50 gezielte Tests im Nachlauf grün. Bestätigte Sessiondaten bleiben von direkten PTYs getrennt. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 8 mit 3a8a41bcb, 32494205f, 4ee391449, 84ffa3e91, 67b124145. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Provider- und Kontofilter, zwei Fenster sowie den kompakten Kopf prüfen. Nicht gebundene Direktstarts bleiben bei den Terminals.
