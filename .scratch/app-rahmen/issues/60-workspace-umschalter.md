---
stage: build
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

- [ ] Die geteilte Workspace-Schaltfläche und das Plus in der Sidebar öffnen den gemeinsamen Umschalter. Tastatureinstieg aus einem Feld. Detailansicht und Sessionübersicht bleiben direkt erreichbar.
- [ ] Durchsuchbare Gruppen zeigen aktive Wahl, Miniaturen und Belegung. Pfeiltasten, Gruppensprünge, Zeilenaktionen, Esc und Fokusrückgabe sind bedienbar.
- [ ] Vorlage aus Formwahl oder aktiver Geometrie speichern, Vorschau und Namensverwaltung. Ansicht speichern zeigt die tatsächlich gespeicherte Arbeitsanordnung.
- [ ] Anwenden mit Vorschau bevorzugt Übernahme bei genug Plätzen und erneute Auswahl bei zu wenig. Leer öffnen bleibt ausdrücklich. Statusleiste zeigt die aktive Ansicht und feste Geometrie.

## Comments

- 2026-12-11: Für die Umsetzung der Schnitte B–F zugeschnitten.
- 2026-12-11: cf824f55; gebaut in Welle 3, Prüfung am Ende.
