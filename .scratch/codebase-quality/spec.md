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
- **fallow** ist teils blockierend (Ticket 61): `fallow dead-code` (ungenutzte Dateien, Exporte, Typen, Abhängigkeiten, doppelte Exporte) und `fallow architecture --cycles` (Import-Zyklen) brechen `npm run check` ab, ohne Baseline. Komplexität und CRAP blockieren seit Ticket 62 gegen einen Deckel als Zahl (`MAX_HEALTH_FINDINGS` in `scripts/quality/quality.mjs`: Funktionen über einer Schwelle, gemessen mit der Coverage aus `npm test`, am 10. Dezember 2026 nach Welle 6: 37, das größte Ergebnis der CI (die Coverage ist je System verschieden); mehr scheitert, weniger meldet, die Zahl von Hand zu senken; keine Liste einzelner Befunde; ohne gemessene Coverage scheitert der Lauf mit `CI=true`, lokal ist es ein Hinweis, Ticket 91). Dateien über der Zeilengrenze (`max-lines`, Ticket 85) sind ebenso ein Deckel als Zahl (`MAX_LONG_FILES` in `scripts/quality/quality.mjs`, am 10. Dezember 2026 nach Welle 6: 27, gezählt aus dem Bericht von `npm run lint`; Ticket 89; fehlt er, scheitert der Lauf mit `CI=true`, Ticket 91). Warnungen sind ein Übergang (Entscheidung vom 10. Dezember 2026): Sobald keine Datei mehr über der Zeilengrenze liegt, wird `max-lines` ein Fehler und `MAX_LONG_FILES` entfällt; sobald die Befunde einer Warnung von fallow abgebaut sind (Komplexität und CRAP, Duplikate, verschlechterte Befunde in `quality:change`), wird sie ein Fehler ohne Deckel. Die Urteile melden das, wenn ein Deckel 0 erreicht. Duplikate bleiben berichtend, bis Ticket 06 sie ebenfalls blockierend macht (ohne Baseline, in `npm run check` und in CI); Ticket 06 senkt den Deckel auf 0 und entfernt ihn. `npm run quality:change` führt `fallow audit --base <Merge-Basis zu main>` aus und prüft nur, was eine Änderung hinzufügt (`-- --base <Ref>` für einen anderen Ausgangspunkt).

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
- **Ausnahmen:** die von Vite gebündelten UI-Pakete gelten nicht als „devDependency in Produktion“; die gleichnamigen Exporte der i18n-Kataloge (`src/shared/i18n/de|en`) nicht als doppelte Exporte. E2E-Code (`tests/e2e/**`) und die Skripte `scripts/measure-pty-start.mjs`, `scripts/measure-terminal.mjs` und `scripts/smoke-win-package.mjs` zählen nicht für Komplexität und CRAP (`health.ignore`): Sie laufen nur gegen Playwright, ConPTY oder die gepackte App, Vitest-Coverage erreicht sie nicht (Entscheidung des Nutzers vom 2026-12-08, Ticket 17). Sonst keine Ausnahmen und keine `fallow-ignore`-Kommentare.

## Offene Fragen

- Keine; die CRAP-Befunde sind in Ticket 17 eingeordnet und auf die Tickets 18–31 verteilt, E2E-Code und Mess-Skripte sind ausgenommen (siehe „Ausnahmen“).

## Tickets

[issues/](issues/)
