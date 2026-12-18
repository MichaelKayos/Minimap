---
stage: verify
---

# 26: Schnelle Schleife: `check:fast`, `test:watch`, Lint-Tests als eigenes Projekt

**Früher:** `codebase-quality/73`

**What to build:** Eine Prüfung für die innere Schleife unter 90 s (`check:fast`), `test:watch` und die Lint-Tests als eigenes Vitest-Projekt; Coverage nur noch in `check`.

**Type:** task

**Blocked by:** 25

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 0.2. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7. **Was:** `npm run check:fast` (Typprüfung, oxlint, betroffene Unit-Tests ohne Coverage), `npm run test:watch`, die Tests unter `tests/lint/` als eigenes Vitest-Projekt `lint` (sie starten ESLint und dauern lange). Coverage nur noch in `check`. In CLAUDE.md unter „Commands“ steht, wann welcher Befehl gilt; `check` bleibt die Bedingung vor der Prüfspalte.

## Abnahmekriterien

- [x] `check:fast` läuft auf diesem Rechner unter 90 s; Zeit im Ticket.
- [x] `npx vitest run --project lint` und `--project node`/`dom` laufen einzeln.
- [x] `npm run check` prüft denselben Umfang wie vorher (Zahl der Testdateien vorher und nachher im Ticket).

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
- 2026-12-09, umgesetzt (Kriterien nicht abgehakt, Prüfung offen):
  - **Neu:** `npm run check:fast` (`typecheck`, `oxlint`, `vitest run --changed` auf `node`, `dom`, `ssr`, ohne Coverage), `npm run test:watch`, Vitest-Projekt `lint` für `tests/lint/**/*.test.ts` (aus `node` ausgenommen). Coverage bleibt allein in `npm test`, also in `check`. CLAUDE.md unter „Commands“ ergänzt.
  - **Entscheidung Basis:** `--changed` ohne Ref vergleicht mit dem Arbeitsbaum (unversionierte und uncommittete Änderungen). `--changed main` taugt hier nicht: `main` liegt 1755 Dateien hinter `feature/fundament`, es liefe alles. Nach dem Commit läuft nichts; wer gegen einen Ref prüfen will, ruft `npm run check:fast -- --changed <ref>` (bei einem Skript mit `&&`-Kette hängt das Argument am letzten Befehl, also an vitest). `lint` ist nicht dabei: Die Regeltests starten ESLint und gehören zu `check`. Ändert sich `vitest.config.ts` oder `package.json`, startet Vitest alle Tests.
  - **Zeit `check:fast`** (8 Kerne, 7 GB, einzeln gemessen): Änderung an einer Blattdatei (`src/shared/title-bar.ts`, 46 Tests): 21,7 s. Ungünstigster Fall, Änderung an `src/shared/commands.ts` (importiert fast überall, 464 Testdateien): 57 s und 61 s inklusive Typprüfung (19,6 s) und oxlint (0,3 s). Beides unter 90 s.
  - **Einzelprojekte** (`npx vitest run --project <name>`): `node` 201 Dateien, 12 s; `lint` 21 Dateien, 9 s; `ssr` 30 Dateien, 2,6 s; `dom` 233 Dateien, 44 s. Alle grün.
  - **Testdateien vorher/nachher** (`vitest list --filesOnly`): vorher `node` 222 (davon 21 unter `tests/lint/`), `dom` 233, `ssr` 30, gesamt 485. Nachher `node` 201, `lint` 21, `dom` 233, `ssr` 30, gesamt 485. Gleicher Umfang, `npm test` und `check` führen alle vier Projekte aus. `npm run check` selbst wurde nicht gelaufen (Speicher, parallele Agenten).
  - CI (`.github/workflows/checks.yml`) unverändert: Kein gerufener Skriptname hat sich geändert.
- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
