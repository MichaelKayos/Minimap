---
stage: verify
references:
  - .scratch/app-rahmen/specs/gespeicherte-anordnungen.md
---

# 60: Workspace-Auswahl und Vorlagendialoge

**What to build:** Workspace-Auswahl und Vorlagendialoge, nach den Entscheidungen und dem Clickdummy der Workspace-Spezifikation.

**Type:** task

**Blocked by:** 58, 59

**Status:** ready-for-agent

## Grundlage

[Plan](../specs/gespeicherte-anordnungen.md), Abschnitt 2–4 und 6 C–F. [Clickdummy](../prototype/gespeicherte-anordnungen/README.md).

## Abnahmekriterien

- [x] Die geteilte Workspace-Schaltfläche und das Plus in der Sidebar öffnen den gemeinsamen Umschalter. Tastatureinstieg aus einem Feld. Detailansicht und Sessionübersicht bleiben direkt erreichbar.
- [x] Durchsuchbare Gruppen zeigen aktive Wahl, Miniaturen und Belegung. Pfeiltasten, Gruppensprünge, Zeilenaktionen, Esc und Fokusrückgabe sind bedienbar.
- [x] Vorlage aus Formwahl oder aktiver Geometrie speichern, Vorschau und Namensverwaltung. Ansicht speichern zeigt die tatsächlich gespeicherte Arbeitsanordnung.
- [x] Anwenden mit Vorschau bevorzugt Übernahme bei genug Plätzen und erneute Auswahl bei zu wenig. Leer öffnen bleibt ausdrücklich. Statusleiste zeigt die aktive Ansicht und feste Geometrie.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: cf824f55; gebaut in Welle 3, Prüfung am Ende.

- 2026-12-11 – npm run check grün mit 7880 bestandenen Tests in 652 Dateien und 31 plattformbedingten Überspringern. npm run quality:change -- --base 18d48160 grün ohne neue Befunde. npm run build:e2e grün.
- Fake Electron unter Windows: Im vollen Lauf 171 bestanden, 16 fehlgeschlagen und drei nicht ausgeführt. Beide vorübergehenden Fehler und die drei nicht ausgeführten Fälle wurden separat wiederholt. Über alle 190 Fälle sind 174 bestanden und 16 gleichartig auf der PR-Basis 18d48160 fehlgeschlagen. Alle vier Workspace-Fälle sind im vollen Lauf und mit Aufnahmen bestanden.
- cf824f55, 54c37847, fbbe6fa8 und 5574878f. Von Hand bleiben Screenreader und die Suche bei langen lokalisierten Namen. Wenn sich der Arbeitsstand während eines Namensdialogs durch Dateibeobachtung ändert, kann die Vorschau kurz vom gespeicherten Stand abweichen.
