# 62: Wertstrom als Workflows und Skillkette

**What to build:** Ein Hauptworkflow mit sieben Teilworkflows, 15 neue Skills, eine prüfbare Spur und die Dokumentation führen Arbeit von der Idee bis zur bewerteten Wirkung.

**Type:** task

**Status:** claimed

Plan: [Wertstrom](../specs/wertstrom.md) · Entscheidungen 1 bis 5

**Anforderungen:** A1, A2, A3, A4, A5, A6, A7

## Abnahmekriterien

- [x] Alle acht Workflows laden ohne Problem, bestehen die Modellprüfung und liegen als Version 1.0.0 vor.
  - Prüfung: standard · Test der Projekt-Workflows · manual
  - Beleg: test · tests/unit/main/workflows/project-workflows.test.ts, veröffentlichte Fassung gleich dem Entwurf · 33d341030
- [x] Jeder Skill der Kette existiert, sein Kopf ist lesbar und die neuen tragen einen Vertrag.
  - Prüfung: standard · Test des Wertstroms · manual
  - Beleg: test · tests/unit/shared/workflows/bpmn/wertstrom.test.ts, 15 Skills mit Kopf und Vertrag · 33d341030
- [x] Die acht Szenarien laufen durch die Ablaufsteuerung, mit Rücksprung oder Abbruch.
  - Prüfung: standard · Test des Wertstroms · manual
  - Beleg: test · tests/unit/shared/workflows/bpmn/wertstrom.test.ts, dazu jede Bedingung jeder Phase · 33d341030
- [x] Ein Hauptlauf startet freigegebene Teilläufe und geht nach einem Neustart weiter.
  - Prüfung: standard · Test des Monitors · manual
  - Beleg: test · tests/unit/main/workflows/monitor/wertstrom.test.ts · 33d341030
- [x] Die Spur meldet Lücken und zählt Belege statt Häkchen.
  - Prüfung: standard · Test des Skripts · manual
  - Beleg: test · tests/unit/scripts/wertstrom.test.ts, Belegregel gegen readEvidence der App · 33d341030
- [x] Unabhängige Prüfungen von Workflow und Skills sind gelaufen, Befunde behoben oder als Lücke vermerkt.
  - Prüfung: review · Prüfberichte · manual
  - Beleg: manuell · Drei Prüfungen durch Agenten ohne Vorwissen und eine Nachprüfung, Ergebnis in docs/wertstrom/validierung.md
- [ ] Ein kleines Vorhaben läuft mit echten Agenten durch eine Phase.
  - Prüfung: critical · Lauf durch einen Menschen in der App · manual

## Comments

- 2026-12-22: CI des Entwurfs auf 33d341030 grün, `npm run quality:change` ohne neuen Befund, gezielte Tests 194 bestanden. Ein voller lokaler `npm run check` wurde nach Typen, Lint, Build und Budget (alle bestanden) abgebrochen, weil der Merge von main den Stand darunter änderte; maßgeblich ist die CI.
- Offen: Das letzte Kriterium. Kein Lauf mit echten Agenten, die Antworten waren gestellt. Darum bleibt das Ticket außerhalb der Prüfspalte.
- Bekannte Grenzen: Freigabe jeder Phase vor dem ersten Hauptlauf (64), Hauptlauf löst sich nach Neustart oder Blockade von der Phase (66), Werte tippt ein Mensch ein (63). Alle in `docs/wertstrom/luecken.md`.
- Abweichung von der Definition of Done: Der Nutzer hat den Merge nach grüner CI am 22.12.2026 beauftragt, obwohl das letzte Kriterium offen ist und `prove-pr-done` nicht lief.
- 2026-12-23: Die Grenzen aus 63, 64 und 66 sind in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335) behoben. Offen bleibt der Lauf mit echten Agenten.
