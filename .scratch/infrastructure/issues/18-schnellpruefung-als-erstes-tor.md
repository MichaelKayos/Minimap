---
stage: build
---

# 18: Schnellprüfung als erstes Tor der CI

**Früher:** `technik/225`

**What to build:** Ein Job „Schnellprüfung“ auf `ubuntu-latest` prüft `format:check`, `oxlint`, die Typprüfung und fallow ohne Coverage (Dead Code, Zyklen, Grenzen, Duplikate). Alle übrigen Jobs beider Workflows hängen mit `needs` an ihm, und die Schritte, die er abdeckt, entfallen dort. Spec: `.scratch/infrastructure/specs/ci-tempo.md` (Entscheidung 1).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `checks.yml` und `electron-e2e.yml` haben einen Job „Schnellprüfung“; jeder andere Job hat ihn in `needs`.
- [x] Ein npm-Skript (z. B. `quality:static`) führt die fallow-Blöcke ohne Coverage aus. CRAP und Komplexität mit Coverage bleiben im Job mit `npm test`.
- [ ] Ein Formatfehler oder ein ungenutzter Export lässt den Lauf nach höchstens etwa 4 Minuten rot werden. Gemessen im PR.
- [x] `docs/electron-testing.md` (oder die CI-Doku) beschreibt die neue Reihenfolge.

## Comments

Geprüft am 15.12.2026 im Worktree `ci-tempo-1` (Branch `feature/ci-tempo-1`): `npm run format:check`, `npm run check:fast`, `npx vitest run tests/unit/scripts`, `npm run quality:change -- --base d9661abc2` grün; YAML mit `@action-validator/cli` geprüft. `npm run check`: Formatprüfung, Typprüfung und Lint grün; der erste `npm test` scheiterte unter Last anderer Sessions an 5 Tests ohne Bezug zur Änderung (`setup.test.ts` Timeout, `App.test.ts`, `EndedList.test.ts`, `reichweite-der-shells.test.ts`), die einzeln grün liefen. Danach `MINIMAP_TEST_WORKERS=6 npm test` grün (13719 Tests), `build`, `budget`, `quality` und `CI=true npm run quality:health` (0 Funktionen über einer Schwelle) grün. Kein CI-Lauf: nichts gepusht.

- Offen, nur im PR messbar: Rot nach höchstens etwa 4 Minuten bei Formatfehler oder ungenutztem Export. Erwartet: Setup etwa 1–2 min, Format und oxlint Sekunden, `quality:static` etwa 30 s.
- Die Schnellprüfung ist ein wiederverwendbarer Workflow (`schnellpruefung.yml`), den beide Workflows aufrufen; bei einem PR läuft sie zweimal (je Workflow, `needs` geht nicht über Workflows).
- Die Heap-Grenze steht nicht im Skript `typecheck`: Mit `node … typescript/bin/tsc` erkennt fallow `tsc` nicht mehr, das TypeScript-Plugin fällt weg und `quality:static` meldet doppelte Exporte. Darum `NODE_OPTIONS` in den Workflows.
- Spannung zu 227: Die Typprüfung läuft unter Node 24 nur in der Schnellprüfung, unter Node 26 (macOS) zusätzlich, weil 227 es verlangt.
