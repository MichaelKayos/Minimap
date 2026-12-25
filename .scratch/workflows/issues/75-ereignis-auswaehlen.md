---
stage: verify
---
# 75: Ereignis mit Namen und Auswahllisten wählen

**What to build:** Autopilot-Dialog und Workflow-Editor nutzen dieselbe Ereigniswahl mit Gruppen, Suche und Auswahllisten für die Filter.

**Type:** task

**Blocked by:** 70

**Status:** ready-for-agent

Plan: [Autopiloten](../specs/autopiloten.md)

## Abnahmekriterien

- [x] Jedes auswählbare Ereignis hat einen Namen in de und en; ein Ereignis ohne Namen lässt einen Test scheitern.
  - Prüfung: standard · Unit-Test · manual
- [x] Felder mit festen Werten sind Auswahllisten, Labels und Spalten kommen aus dem Projekt.
  - Prüfung: standard · Komponententest · manual
- [x] Die Wahl geht vollständig mit der Tastatur.
  - Prüfung: standard · Komponententest · manual
- [x] Vorhandene Auslöser und Warteknoten behalten ihre Werte.
  - Prüfung: standard · Komponententest · manual

## Comments

23.12.2026 · Aus dem Wunsch nach mehreren Autopiloten je Projekt.

23.12.2026 · Gebaut (ab 981cb818c), Prüfung am Ende. Labels sind ein Textfeld mit Vorschlägen aus den Labels der gelesenen Pull Requests, keine geschlossene Auswahl: `.minimap/pr-labels.json` liest die App nicht.

25.12.2026 · Fertig zur Prüfung. Für den Warteknoten prüft jetzt ein eigener Test, dass gespeicherte Werte bleiben. Labels sind Vorschläge an einem Textfeld, damit auch ein noch nicht benutztes geht. Geprüft mit `Entwurf grün` auf `82910aa67` und einer Durchsicht aller Kriterien gegen die Tests; für den Merge zählt `CI grün` auf dem letzten Commit.

25.12.2026 · Stand nach dem Merge von `main` und dem Polierdurchgang, Commit `8f30559c2`: `check:push -- --voll` bestanden; `check:fast -- bd8fa8bdc` bestanden (35 733 Tests, 111 übersprungen); `quality:change` ohne neuen Befund (CRAP geschätzt, die CI misst). Die E2E-Suite läuft in der CI des Pull Requests, lokal auf diesem Stand nicht.
