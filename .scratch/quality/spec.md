---
title: "Quality"
description: "Codequalität messbar halten: Lint, Typprüfung, Formatierer, fallow mit totem Code, Duplikaten, Komplexität und CRAP."
epic: "software-design"
---

# Quality

Teil des Epics „Software Design“ (bis 18. Dezember 2026 „Cross Cutting Concerns“). Die Tickets kamen am 17. Dezember 2026 aus den aufgelösten Bereichen `technik` und `codebase-quality`; jedes nennt unter **Früher:** seine alte Nummer, die ganze Tabelle steht in [cross-cutting.tsv](../../docs/agents/scratch-migration/cross-cutting.tsv).

Am 18. Dezember 2026 zogen die offenen Tickets, die klar zu einem Baustein gehören, in die Bausteine des Epics „Software Design“; die Zuordnung steht in [software-design.tsv](../../docs/agents/scratch-migration/software-design.tsv), die Karten der Bausteine nennen, was hier bleibt.

## Spezifikationen

- [Feinschliff: vom funktionierenden Stand zum fertigen Produkt](specs/feinschliff.md), dazu [Abschluss](specs/feinschliff-abschluss.md), [Review](specs/feinschliff-review.md) und [PR-7-Beschreibung](specs/feinschliff-pr7-beschreibung.md)
- [Nachlauf: was die Abschluss-Review des Feinschliffs fand](specs/nachlauf.md)

## Ziel

oxlint läuft **neben** ESLint als schneller erster Durchlauf. ESLint bleibt für die Regeln, die oxlint (noch) nicht abdeckt, etwa Vue-Templates und `eslint-plugin-boundaries`. fallow kommt obendrauf und prüft, was ESLint nicht prüft: toter Code, ungenutzte Exporte, Dateien und Abhängigkeiten, Duplikate und Komplexität.

## Nutzer

- **Entwickler** lokal über `npm run check` und in CI (`.github/workflows/checks.yml`).
- **KI-Sessions** führen `npm run check` aus, bevor sie Abnahmekriterien abhaken. Das steht als Regel in `CLAUDE.md` und in `docs/agents/issue-tracker.md` („Closing implementation tickets“); kein Hook.

## Einführung

- **oxlint** bricht wie ESLint den Lauf ab, sobald es etwas findet.
- **fallow** blockiert `npm run check` und die CI bei totem Code, Import-Zyklen, Grenzverletzungen, Duplikaten und jedem Befund für Komplexität oder CRAP. Seit `fc09b990` steht `MAX_HEALTH_FINDINGS` in [`scripts/quality/quality.mjs`](../../scripts/quality/quality.mjs) auf 0. Die Gesundheitsprüfung verwendet die Coverage aus `npm test`. Ohne Coverage überspringt ein lokaler Qualitätslauf diese Prüfung mit einem Hinweis, in CI schlägt der Schritt fehl (Ticket 39).
- **ESLint** meldet jede Überschreitung der Zeilengrenze als Fehler. `max-lines` setzt die Grenze je Datei auf 400 Codezeilen unter `src/` und 450 unter `tests/`. Der frühere Deckel für Warnungen diente der Übergangsphase (Tickets 37 und 38).
- **`npm run quality:change`** prüft die Änderung mit `fallow audit --base <Merge-Basis zu main>` und danach die Grenzen zwischen den Ordnern des Hauptprozesses. `-- --base <Ref>` setzt für den Audit einen anderen Ausgangspunkt.

## Umfang

- **fallow** mit allen Analysen: toter Code (ungenutzte Dateien, Exporte, Typen, Abhängigkeiten), Duplikate und Komplexität/Health (Hotspots, zu komplexe Funktionen).
- **oxlint** übernimmt alle Regeln, die es abdeckt; `eslint-plugin-oxlint` schaltet genau diese Regeln in ESLint ab. Jede Regel läuft nur einmal, ESLint behält den Rest (Vue-Templates, `boundaries`, typbasierte Regeln).

## Grenzen

- Installation nur über npm als `devDependencies`, Versionen exakt gepinnt (ohne `^`).
- Läuft unter Windows und macOS (beide Werkzeuge bringen native Binaries pro Plattform mit; kein zusätzliches Install-Skript in `allowScripts` ohne Begründung).
- Die einzige ESLint-Unterdrückung (`no-misleading-character-class` in `src/main/rename/prompt-screen.ts`) zieht mit um, wenn oxlint die Regel übernimmt.

## Schwellen (Tickets 12 und 23)

- **Duplikate:** fallow-Standard, mindestens 5 Zeilen / 50 Tokens. Tests (`**/*.test.ts`, `tests/**`) sind von der Duplikat-Prüfung ausgenommen.
- **Komplexität:** fallow-Standard, zyklomatisch 20, kognitiv 15.
- **CRAP:** beruht auf echter Coverage aus Vitest (Ticket 19, `.ts`, `.mjs` und `.vue`), Schwelle 30 (fallow-Standard), in Ticket 23 bestätigt und als `health.maxCrap` in `.fallowrc.jsonc` eingetragen. fallow meldet ab 30,0 einschließlich; Ziel der Aufräum-Tickets ist darum „CRAP unter 30“. Code, den nur E2E prüft, bekommt Unit-Tests oder wird vereinfacht; E2E-Coverage wird nicht gemessen.
- **Ausnahmen:** die von Vite gebündelten UI-Pakete gelten nicht als „devDependency in Produktion“; die gleichnamigen Exporte der i18n-Kataloge (`src/shared/i18n/de|en`) nicht als doppelte Exporte. E2E-Code (`tests/e2e/**`) und die Skripte `scripts/measure-pty-start.mjs`, `scripts/measure-terminal.mjs` und `scripts/smoke-win-package.mjs` zählen nicht für Komplexität und CRAP (`health.ignore`): Sie laufen nur gegen Playwright, ConPTY oder die gepackte App, Vitest-Coverage erreicht sie nicht (Entscheidung des Nutzers vom 2026-12-08, Ticket 23). Sonst keine Ausnahmen und keine `fallow-ignore`-Kommentare.

## Offene Fragen

- Keine; die CRAP-Befunde sind in Ticket 23 eingeordnet und auf die Tickets testarchitektur/26, testarchitektur/27, testarchitektur/28, testarchitektur/29, testarchitektur/30, testarchitektur/31, testing/75, testarchitektur/32, testarchitektur/33, testarchitektur/34, testarchitektur/35, testarchitektur/36, testarchitektur/37, testarchitektur/38 verteilt, E2E-Code und Mess-Skripte sind ausgenommen (siehe „Ausnahmen“).

## Tickets

[issues/](issues/)
