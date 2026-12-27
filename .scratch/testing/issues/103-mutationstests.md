---
stage: verify
---
# 103: Mutationstests mit Stryker, von Hand

**Früher:** `codebase-quality/86`

**What to build:** Stryker als Werkzeug für Mutationstests; nur von Hand ausgelöst, ohne Schwelle, die blockiert.

**Type:** task

**Status:** ready-for-agent

Bezug: Entscheidung vom 10. Dezember 2026 (Gespräch während Welle 4 der [Politur](../../architecture/specs/politur.md)).

## Entwurf

`@stryker-mutator/core` und `@stryker-mutator/vitest-runner` als Entwicklungsabhängigkeit. `npm run test:mutation` startet `stryker run` mit `stryker.config.mjs`; Vitest läuft dabei über `vitest.mutation.config.ts` (Projekte `node`, `dom`, `ssr`, ohne `lint` und ohne Coverage). Nicht in `check`, nicht in `check:full`, nicht in der CI; `thresholds.break` ist `null`. Der HTML-Bericht liegt unter `reports/mutation/` (ignoriert), inkrementell, damit spätere Läufe nur Geändertes prüfen. Meist eingegrenzt: `npm run test:mutation -- --mutate "src/shared/workflow/**/*.ts"`.

## Abnahmekriterien

- [x] `npm run test:mutation -- --mutate <datei>` läuft durch und schreibt den Bericht.
- [x] Nichts in `check`, `check:full` oder der CI startet Stryker.
- [x] `docs/architecture.md` (Werkzeuge) nennt das Kommando und dass es nicht blockiert.

## Comments

- 2026-12-10, angelegt und eingebaut (Koordinator).
- 2026-12-10, Probelauf `npm run test:mutation -- --mutate src/shared/util/as-object.ts --concurrency 1`: 13 Mutanten, 13 getötet, Score 100 %, Bericht unter `reports/mutation/index.html`, 6 Minuten 34 Sekunden; der erste Lauf (alle Tests, mit Abdeckung je Test) braucht davon rund 2 Minuten. Zwei Fehler auf dem Weg: `ignorePatterns` `out*` traf auch `src/main/page/outgoing.ts`, jetzt an der Wurzel verankert (`/out`); `.scratch` muss in den Sandbox-Ordner, weil ein Test die Tickets dieses Repos liest.
- 2026-12-10, Ende Welle 4: `npm run check` grün (534 Testdateien, 6010 Tests), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün (`49afee36`, Windows und macOS). In die Prüfspalte.

- 2026-12-23: „Nicht in der CI“ wird abgelöst: Stryker soll nachts laufen, weiter ohne Schwelle ([testarchitektur/106](../../testarchitektur/issues/106-stryker-nachts.md)).
