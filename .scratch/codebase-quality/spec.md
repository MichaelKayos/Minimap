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
- **fallow** startet nur berichtend: Es läuft und zeigt Befunde, bricht aber nichts ab. Erst werden die vorhandenen Befunde in eigenen Tickets aufgeräumt, dann wird fallow in einem Schritt blockierend (keine Baseline), in `npm run check` und in CI, für alle Kategorien einschließlich CRAP (Ticket 06).

## Umfang

- **fallow** mit allen Analysen: toter Code (ungenutzte Dateien, Exporte, Typen, Abhängigkeiten), Duplikate und Komplexität/Health (Hotspots, zu komplexe Funktionen).
- **oxlint** übernimmt alle Regeln, die es abdeckt; `eslint-plugin-oxlint` schaltet genau diese Regeln in ESLint ab. Jede Regel läuft nur einmal, ESLint behält den Rest (Vue-Templates, `boundaries`, typbasierte Regeln).

## Grenzen

- Installation nur über npm als `devDependencies`, Versionen exakt gepinnt (ohne `^`).
- Läuft unter Windows und macOS (beide Werkzeuge bringen native Binaries pro Plattform mit; kein zusätzliches Install-Skript in `allowScripts` ohne Begründung).
- Die einzige ESLint-Unterdrückung (`no-misleading-character-class` in `src/main/rename/prompt-screen.ts`) zieht mit um, wenn oxlint die Regel übernimmt.

## Schwellen (Tickets 05 und 17)

- **Duplikate:** fallow-Standard, mindestens 5 Zeilen / 50 Tokens. Tests (`**/*.test.ts`, `tests/**`) sind von der Duplikat-Prüfung ausgenommen.
- **Komplexität:** fallow-Standard, zyklomatisch 20, kognitiv 15.
- **CRAP:** beruht auf echter Coverage aus Vitest (Ticket 13, `.ts`, `.mjs` und `.vue`), Schwelle 30 (fallow-Standard), in Ticket 17 bestätigt und als `health.maxCrap` in `.fallowrc.jsonc` eingetragen. fallow meldet ab 30,0 einschließlich; Ziel der Aufräum-Tickets ist darum „CRAP unter 30“. Code, den nur E2E prüft, bekommt Unit-Tests oder wird vereinfacht; E2E-Coverage wird nicht gemessen.
- **Ausnahmen:** die von Vite gebündelten UI-Pakete gelten nicht als „devDependency in Produktion“; die gleichnamigen Exporte der i18n-Kataloge (`src/shared/i18n/de|en`) nicht als doppelte Exporte. Sonst keine Ausnahmen und keine `fallow-ignore`-Kommentare.

## Offene Fragen

- Wie mit den CRAP-Befunden im E2E-Code (`tests/e2e/`) und in den Mess- und Smoke-Skripten umgegangen wird, die sich weder sinnvoll mit Vitest prüfen noch nach der Regel vereinfachen lassen: entscheidet der Nutzer (Liste in Ticket 17, `## Comments`). Alle übrigen CRAP-Befunde sind in Ticket 17 eingeordnet und auf die Tickets 18–31 verteilt.

## Tickets

[issues/](issues/)
