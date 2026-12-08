# 92: Unit-Tests unter `tests/unit/`

**What to build:** Alle Unit-Tests, die heute neben ihrem Modul unter `src/` liegen (rund 360 `*.test.ts` und `*.ssr.test.ts`), ziehen nach `tests/unit/` um, mit derselben Ordnerstruktur wie `src/` (aus `src/main/folders.test.ts` wird `tests/unit/main/folders.test.ts`). Dazu die Tests unter `scripts/` (nach `tests/unit/scripts/`). Unter `src/` und `scripts/` bleibt danach kein Test.

**Type:** task

**Blocked by:** alle umgesetzten Tickets der Tauri-Bereitschaft (47 bis 86), damit der Umzug nicht mit laufender Arbeit kollidiert

**Status:** ready-for-agent

Bezug: Wunsch des Nutzers vom 8. Dezember 2026. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Umzug mit `git mv`, damit die Geschichte folgt. Struktur: `tests/unit/<Pfad unter src>`, also `tests/unit/main/…`, `tests/unit/preload/…`, `tests/unit/shared/…`, `tests/unit/renderer/src/…`.
- Die Testhilfen, die heute unter `tests/unit/` liegen (`api-module.ts`, `builders.ts`, `fake-api.ts`, `fake-window.ts`, `mount.ts`, `setup-dom.ts`), bleiben dort; die Spiegelordner kommen daneben. Testhilfen unter `src/` (`*.testutil.ts`, etwa `src/renderer/src/components/render.testutil.ts`, `src/shared/canvas/fixture.testutil.ts`) ziehen mit um.
- Imports in den Tests auf die neuen relativen Pfade umschreiben, ebenso jedes `vi.mock(...)` (rund 70 Dateien nutzen es; der Pfad muss genau auf das gemockte Modul zeigen, sonst greift der Mock still nicht) und Pfade über `import.meta.url` oder `import.meta.glob` (Fixtures, Aufnahmen).
- Fixtures, die auch ein späteres Rust-Backend lesen soll (`src/shared/fixtures/**`), bleiben unter `src/shared/fixtures/`; nur die Tests ziehen um.
- Auch die Tests der Skripte ziehen um: `scripts/**/*.test.ts` nach `tests/unit/scripts/…` (Entscheidung des Nutzers vom 8. Dezember 2026).

## Dateien

- alle `src/**/*.test.ts`, `src/**/*.ssr.test.ts`, `src/**/*.testutil.ts` und `scripts/**/*.test.ts`
- `vitest.config.ts`: `include` der Projekte `node`, `dom` und `ssr` auf `tests/unit/{main,preload,shared}/**`, `tests/unit/renderer/**` (ohne `*.ssr.test.ts`) und `tests/unit/renderer/**/*.ssr.test.ts`, dazu `tests/unit/scripts/**`; Coverage weiter über `src/**` und `scripts/**`
- `eslint.config.js`: `tests = ['**/*.test.ts', 'tests/**']` deckt die neuen Orte ab; die Grenz-Regeln für `src/renderer`, `src/shared` usw. greifen für Tests dann nicht mehr über den Pfad. Prüfen, ob Regeln, die heute auch für Tests unter `src/shared` gelten (etwa kein `node:*`), gewollt sind und neu formuliert werden müssen
- `tests/lint/grenzen.test.ts`, falls es Testpfade unter `src/` voraussetzt
- `.fallowrc.jsonc` (Einträge, Ignores für Tests)
- `tsconfig*.json`: Die Tests müssen weiter typgeprüft werden (heute über `src/**`); Renderer-Tests brauchen die Renderer-Einstellungen (DOM, Vue)
- Doku, die die Lage der Tests beschreibt (`CLAUDE.md`, `docs/`, ADR 0010), in einem Satz anpassen

## Risiken

- Ein `vi.mock` mit altem Pfad scheitert nicht, sondern mockt nichts; der Test läuft dann gegen das echte Modul. Nach dem Umzug die Anzahl der Tests vergleichen und jeden `vi.mock`-Pfad auflösen lassen (etwa ein kleines Skript, das prüft, dass jedes Ziel existiert).
- Lint-Regeln, die Tests unter `src/shared` bisher mit abdeckten, fallen still weg.
- Großer Diff, der jeden offenen Zweig mit Tests berührt: nur umsetzen, wenn keine andere Arbeit offen ist.

## Abnahmekriterien

- [ ] Unter `src/` und `scripts/` liegt keine `*.test.ts`, `*.ssr.test.ts` oder `*.testutil.ts` mehr; alle liegen unter `tests/unit/` in der Struktur von `src/` bzw. `tests/unit/scripts/`.
- [ ] Gleiche Anzahl Testdateien und Tests wie vor dem Umzug (Zahlen unter Comments), keine neu übersprungenen.
- [ ] Jeder `vi.mock`-Pfad zeigt auf ein existierendes Modul (geprüft, Weg unter Comments).
- [ ] Typprüfung und Lint decken die Tests weiter ab.
- [ ] `npm run check` grün.
- [ ] `npm run test:e2e` grün (die zweite Stufe liest Aufnahmen über Pfade).

## Comments
