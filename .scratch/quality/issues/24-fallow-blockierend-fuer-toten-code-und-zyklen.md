---
stage: verify
---

# 24: fallow blockierend für toten Code und Zyklen; `fallow audit` vor der Abnahme

**Früher:** `codebase-quality/61`

**What to build:** Die fallow-Kategorien, die heute ohne Befund sind (ungenutzte Dateien, Exporte, Typen und Abhängigkeiten, doppelte Exporte, Import-Zyklen), brechen `npm run check` ab. Duplikate, Komplexität und CRAP bleiben berichtend, bis `13` entschieden ist. Dazu prüft `fallow audit --base` nur das, was eine Änderung hinzufügt.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.1. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- Stand am 8. Dezember 2026: 0 von 1 027 Dateien und 0 von 1 818 Exporten ungenutzt, keine Zyklen. Das passt zur Entscheidung „keine Baseline“ in der Spezifikation: Diese Kategorien brauchen keine.
- `scripts/quality.mjs` führt `fallow dead-code` und `fallow architecture --cycles` blockierend aus (Exit 1 bleibt 1) und danach `fallow dupes` und `fallow health` berichtend wie bisher.
- `npm run quality:change` (oder ein Argument): `fallow audit --base <Merge-Basis zu main>`. Die Regel in `CLAUDE.md` und in `docs/agents/issue-tracker.md` („Closing implementation tickets“) nennt den Befehl: Eine Änderung fügt keinen neuen Befund hinzu.
- `.github/workflows/checks.yml` folgt.

## Abnahmekriterien

- [x] Ein absichtlich ungenutzter Export lässt `npm run check` scheitern (geprüft, danach wieder entfernt; Ausgabe unter `## Comments`).
- [x] Ein absichtlicher Import-Zyklus lässt `npm run check` scheitern (ebenso).
- [x] Ein Befund zu Komplexität oder Duplikaten lässt den Lauf weiter bestehen.
- [x] `fallow audit --base` läuft über ein Skript aus `package.json`, und die Regel in `CLAUDE.md` nennt es.
- [x] Die Spezifikation des Bereichs beschreibt den neuen Stand.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.1.
- 2026-12-09, umgesetzt in `scripts/quality.mjs` und `package.json` (`quality:change`); `npm run check` grün (413 Testdateien, 4378 Tests; `fallow dead-code` und `fallow architecture --cycles` ohne Befund). Ein erster Lauf scheiterte nur an einem Zeitüberschreitungs-Test (`workflow.test.ts`, 5 s) unter Last durch andere Agenten, zwei weitere wurden vom Speicher beendet (Exit 137); grün mit `VITEST_MAX_WORKERS=2`.
- Absichtlich ungenutzter Export (`export const unusedProbe = 1` in `src/shared/as-object.ts`, danach zurückgesetzt): `npm run quality` endet mit Exit 1:
  ```
  > fallow dead-code
  ● Unused exports (1)
    src/shared/as-object.ts
      :6 unusedProbe
  ✗ 1 export
  ```
- Absichtlicher Import-Zyklus (`probe-c.ts` und `as-object.ts` importieren sich, danach entfernt): Exit 1:
  ```
  > fallow dead-code
  ● Circular dependencies (1)
    src/shared/as-object.ts
      → probe-c.ts → as-object.ts
  ✗ 1 circular dependency
  ```
  Auch `fallow dead-code` meldet Zyklen schon selbst (fallow warnt, ein künftiges Major entfernt das); `architecture --cycles` läuft als zweiter Schritt trotzdem, wie im Entwurf.
- Komplexität und Duplikate: `npm run check` besteht trotz 56 Komplexitäts-/CRAP-Befunden und Duplikaten (`fallow dupes`, `fallow health` laufen berichtend, Exit 0).
- Abweichung: `npm run quality:change` nimmt die Merge-Basis zu `main`. Auf einem Zweig von `feature/fundament` ist das fast der ganze Zweig (1349 Dateien) und der Audit scheitert an geerbten Befunden. Darum akzeptiert das Skript ein eigenes `--base` (`npm run quality:change -- --base feature/fundament` lief grün, Exit 0). Ob die Regel in `CLAUDE.md` diesen Hinweis für Fundament-Zweige braucht, ist offen.
- Nicht geprüft: `.github/workflows/checks.yml` ruft weiter `npm run quality`, das jetzt blockiert; Kommentar und Name dort (noch "nur berichtend") nicht angefasst, da außerhalb des Auftrags ("folgt" im Entwurf). CI läuft derzeit nicht (infrastructure/03). Nichts für Windows oder macOS geprüft.
- `.scratch/quality/spec.md` (Abschnitt Einführung) beschreibt den neuen Stand; Kommentar im Kopf von `scripts/quality.mjs` ebenfalls.
- 2026-12-09, Review: alle Kriterien nachgeprüft, auf dem heutigen Stand (mit der Erweiterung aus 26). `npm run quality` Exit 0 (dead-code, `architecture --cycles` und `--boundaries` ohne Befund; 57 Health-Befunde und Duplikate nur berichtend). Absichtlicher Export `reviewProbe61` in `src/shared/as-object.ts`: Exit 1 bei `fallow dead-code`; absichtlicher Zyklus `as-object.ts` ↔ `probe-c.ts`: Exit 1 („1 circular dependency“, auch `fallow architecture --cycles` allein Exit 1); beides danach entfernt. `npm run quality:change -- --base feature/fundament` Exit 0 ohne Änderung, Exit 1 mit dem Probe-Export; ohne `--base` (Merge-Basis zu `main`) Exit 1 an geerbten Befunden, wie unter „Abweichung“ beschrieben. `npm run check` grün laut Lauf der Welle auf 14b702b (enthält 211b58a). Keine neuen eslint-disable-, fallow-ignore- oder Suppressions-Einträge, nichts außerhalb des Umfangs. Kleinigkeit ohne Kriterium: Der Kommentar in `.github/workflows/checks.yml` vor `npm run quality` sagt noch „Berichtend“; das gehört zu infrastructure/03 oder einem Folge-Commit.
