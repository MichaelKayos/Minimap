---
title: "Codebase & Quality"
description: "This is a cross-cutting feature to track and improve the overall quality"
---

# Codebase & Quality

## Ziel

oxlint läuft **neben** ESLint als schneller erster Durchlauf. ESLint bleibt für die Regeln, die oxlint (noch) nicht abdeckt, etwa Vue-Templates und `eslint-plugin-boundaries`. fallow kommt obendrauf und prüft, was ESLint nicht prüft: toter Code, ungenutzte Exporte, Dateien und Abhängigkeiten, Duplikate und Komplexität.

## Nutzer

- **Entwickler** lokal über `npm run check` und in CI (`.github/workflows/checks.yml`).
- **KI-Sessions** führen `npm run check` aus, bevor sie Abnahmekriterien abhaken. Das steht als Regel in `CLAUDE.md` und in `docs/agents/issue-tracker.md` („Closing implementation tickets“); kein Hook.

## Einführung

- **oxlint** bricht wie ESLint den Lauf ab, sobald es etwas findet.
- **fallow** startet nur berichtend: Es läuft und zeigt Befunde, bricht aber nichts ab. Erst werden die vorhandenen Befunde in eigenen Tickets aufgeräumt, dann wird fallow in einem Schritt blockierend (keine Baseline).

## Umfang

- **fallow** mit allen Analysen: toter Code (ungenutzte Dateien, Exporte, Typen, Abhängigkeiten), Duplikate und Komplexität/Health (Hotspots, zu komplexe Funktionen).
- **oxlint** übernimmt alle Regeln, die es abdeckt; `eslint-plugin-oxlint` schaltet genau diese Regeln in ESLint ab. Jede Regel läuft nur einmal, ESLint behält den Rest (Vue-Templates, `boundaries`, typbasierte Regeln).

## Grenzen

- Installation nur über npm als `devDependencies`, Versionen exakt gepinnt (ohne `^`).
- Läuft unter Windows und macOS (beide Werkzeuge bringen native Binaries pro Plattform mit; kein zusätzliches Install-Skript in `allowScripts` ohne Begründung).
- Die einzige ESLint-Unterdrückung (`no-misleading-character-class` in `src/main/rename/prompt-screen.ts`) zieht mit um, wenn oxlint die Regel übernimmt.

## Offene Fragen

- Schwellen für Duplikate und Komplexität: werden in Ticket 05 anhand des ersten fallow-Berichts festgelegt.

## Tickets

[issues/](issues/)
