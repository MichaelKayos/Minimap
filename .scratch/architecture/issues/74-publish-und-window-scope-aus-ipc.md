---
stage: verify
---
# 74: `publish` und `window-scope` aus `ipc/` herausziehen

**Früher:** `technik/133`

**What to build:** 17 flache Dateien und die Ordner `explorer`, `git`, `workflow` und `sessions` importieren `ipc/publish.ts` oder `ipc/window-scope.ts`, während `ipc/routes` sie zurück importiert. Beide Module sind keine IPC-Schicht, sondern das, was der Hauptprozess von einer Seite weiß.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.3. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- Neuer Ordner `src/main/page/` (oder `pages/`) für `publish.ts`, `window-scope.ts`, `window-question.ts` und `page-health.ts`; `ipc/` behält Router, Absenderprüfung und Routen.
- Regel für `eslint-plugin-boundaries`: Funktionen importieren `page/`, nicht `ipc/`.
- Reiner Umzug mit angepassten Importen und gespiegelten Tests; keine Verhaltensänderung.

## Abnahmekriterien

- [x] Außerhalb von `src/main/ipc/` und `src/main/app/` importiert nichts aus `src/main/ipc/` (Lint mit Test).
- [x] Die gespiegelten Tests liegen unter `tests/unit/main/page/`.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.3.
- 2026-12-09, umgesetzt (nach 65 auf `feature/fundament` neu aufgesetzt). `publish.ts`, `window-scope.ts`, `outgoing.ts`, `page-health.ts` und `window-question.ts` liegen unter `src/main/page/`, die Tests von `publish`, `window-scope` und `page-health` unter `tests/unit/main/page/`. Importe, Pfade in `tests/lint`, im ADR 0014 und in Kommentaren angepasst; kein Verhalten geändert.
- Abweichung vom Entwurf: Auch `outgoing.ts` zog um (von `publish` und vom Router genutzt; sonst bliebe ein Import aus `ipc/`). Die Zone `main-mit-ipc` in `.fallowrc.jsonc` ist gestrichen: `main` importiert `ipc` nicht mehr, fallow prüft es. Für ESLint kommt eine Regel in `policies` (`boundaries/dependencies`, `main` -> `main-ipc` verboten) mit Test in `tests/lint/grenzen.test.ts`; das Muster `main` gilt auch für gespiegelte Tests unter `tests/unit/main`.
- Geprüft auf Linux: `VITEST_MAX_WORKERS=1 npm run check` Exit 0; `npm run quality:change -- --base feature/fundament` Exit 0, "No introduced issues".
- 2026-12-09, Review: Alle Kriterien gelten. Kein Import aus `src/main/ipc/` außerhalb von `app/` und `ipc/` (grep über `src/main` und `tests/unit/main`); die neue Policy in `eslint.config.js` (`main` -> `main-ipc` verboten) mit Test in `tests/lint/grenzen.test.ts` grün; die Zone `main-mit-ipc` in `.fallowrc.jsonc` ist gestrichen, `main` darf nur noch `ports`, `adapters`, `shared` – die Regeln sind enger, nicht lockerer. Gespiegelte Tests unter `tests/unit/main/page/` (`publish`, `window-scope`, `page-health`); `window-question` und `outgoing` hatten vorher keinen eigenen Test. Keine neuen `eslint-disable`, `fallow-ignore` oder Einträge in `eslint-suppressions.json`. `npm run check:full` der Welle an 4ebcace3 Exit 0. Kleinigkeit ohne Folgen: Die Regelzeile `{ "from": "main", … }` in `.fallowrc.jsonc` ist falsch eingerückt.
