# Research Plugin-Architektur: Zusammenfassung

Feature-Discovery-Research vom 2026-12-13 (Skill `feature-discovery-research`, Modus standard, sieben Perspektiven als Subagenten, kritisches Review). Das vollständige Dossier mit Evidenzregister (E-001 bis E-168), Befunden (F-001 bis F-077), Opportunity Tree, Experimenten EXP-01 bis EXP-09 und Story-Vorschlägen liegt lokal unter `docs/research/feature-research/plugin-architecture/` (von Git ignoriert, siehe `.gitignore`).

## Empfehlung der Research

**reshape**, Vertrauen mittel: Kern-Erweiterungen fest eingebaut auf abgeleiteten Registries; deklarative Erweiterungen in Dateien; Code von Nutzern erst später und abgeschottet (ohne Node, Capabilities über einen Broker im Hauptprozess). Das Grilling hat sich für eine API für Kern und Nutzer mit schwächerer Abschottung entschieden ([ADR 0021](../../../../docs/adr/0021-eine-plugin-api-fuer-kern-und-nutzer.md)).

## Stärkste Befunde

1. Jede Funktion ändert dieselben 6 bis 16 gemeinsamen Dateien; keine lässt sich abschalten (F-002). Die Zahl der Dateien je Änderung sinkt durch die Registries schon (F-001).
2. Obsidians Laufzeitmodell (Plugins mit allen Rechten der App, kein Rechtemodell) würde in Minimap den abgeschotteten Renderer aufheben; ein Renderer-Teil im App-Fenster könnte in Sessions schreiben, die das Fenster hält (F-025, F-065, F-067, E-168).
3. Kein Minimap-Nutzer hat bisher nach Erweiterungen gefragt (F-004); Ökosysteme folgen einer Nutzerbasis (F-010).

## Experimente

- **EXP-09 (gelaufen, gestützt):** 25 von 419 nachgespielten Merges hatten Konflikte in gemeinsamen Registrierungsdateien (`src/main/ipc/routes/all.ts` 13, `src/main/app/compose.ts` 6, `src/shared/commands.ts` 4, weitere je 1 bis 2), fast alle in Abgleichen zwischen Branches vor dem Merge nach main. Keine Funktion wurde je abgeschaltet oder zurückgenommen; die eine Entfernung (PR 37, fester Layoutmodus) hätte kein Schalter abgedeckt. Grenzen: 15 Tage Historie; ein Plugin-Schnitt beseitigt Textkonflikte, nicht inhaltliche.
- **EXP-04 (offen):** Spike typisierte Registries mit der Inbox, Ticket [02](../../issues/02-spike-registries-aus-einer-liste.md).
- **EXP-01 (offen):** Interviews mit Entwicklern, die mehrere Claude-Code-Sessions parallel nutzen: Welche Anpassungen fehlen ihnen?
- **EXP-02 (offen, nach Veröffentlichung):** Bauen Menschen außerhalb des Kernteams Erweiterungen?

## Grenzen

Die Solutions-Perspektive endete am Budget (30 von 30 Quellen); kein gescheiterter Plugin-Host untersucht; Belege zum Wartungsproblem nur intern; Seiten von code.claude.com und Raycast trugen an Agenten gerichtete Anweisungen, die nicht befolgt und mit geringem Vertrauen gewertet wurden.
