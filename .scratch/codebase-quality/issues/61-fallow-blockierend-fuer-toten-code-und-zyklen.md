# 61: fallow blockierend für toten Code und Zyklen; `fallow audit` vor der Abnahme

**What to build:** Die fallow-Kategorien, die heute ohne Befund sind (ungenutzte Dateien, Exporte, Typen und Abhängigkeiten, doppelte Exporte, Import-Zyklen), brechen `npm run check` ab. Duplikate, Komplexität und CRAP bleiben berichtend, bis `06` entschieden ist. Dazu prüft `fallow audit --base` nur das, was eine Änderung hinzufügt.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- Stand am 8. Dezember 2026: 0 von 1 027 Dateien und 0 von 1 818 Exporten ungenutzt, keine Zyklen. Das passt zur Entscheidung „keine Baseline“ in der Spezifikation: Diese Kategorien brauchen keine.
- `scripts/quality.mjs` führt `fallow dead-code` und `fallow architecture --cycles` blockierend aus (Exit 1 bleibt 1) und danach `fallow dupes` und `fallow health` berichtend wie bisher.
- `npm run quality:change` (oder ein Argument): `fallow audit --base <Merge-Basis zu main>`. Die Regel in `CLAUDE.md` und in `docs/agents/issue-tracker.md` („Closing implementation tickets“) nennt den Befehl: Eine Änderung fügt keinen neuen Befund hinzu.
- `.github/workflows/checks.yml` folgt.

## Abnahmekriterien

- [ ] Ein absichtlich ungenutzter Export lässt `npm run check` scheitern (geprüft, danach wieder entfernt; Ausgabe unter `## Comments`).
- [ ] Ein absichtlicher Import-Zyklus lässt `npm run check` scheitern (ebenso).
- [ ] Ein Befund zu Komplexität oder Duplikaten lässt den Lauf weiter bestehen.
- [ ] `fallow audit --base` läuft über ein Skript aus `package.json`, und die Regel in `CLAUDE.md` nennt es.
- [ ] Die Spezifikation des Bereichs beschreibt den neuen Stand.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
