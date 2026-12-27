---
stage: verify
---

# 18: Unit-Tests unter `tests/unit/`

**Früher:** `technik/92`

**What to build:** Alle Unit-Tests, die heute neben ihrem Modul unter `src/` liegen (rund 360 `*.test.ts` und `*.ssr.test.ts`), ziehen nach `tests/unit/` um, mit derselben Ordnerstruktur wie `src/` (aus `src/main/folders.test.ts` wird `tests/unit/main/folders.test.ts`). Dazu die Tests unter `scripts/` (nach `tests/unit/scripts/`). Unter `src/` und `scripts/` bleibt danach kein Test.

**Type:** task

**Blocked by:** alle umgesetzten Tickets der Tauri-Bereitschaft (architecture/15 bis user-interface/01), damit der Umzug nicht mit laufender Arbeit kollidiert

**Status:** ready-for-agent

Bezug: Wunsch des Nutzers vom 8. Dezember 2026. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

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

- [x] Unter `src/` und `scripts/` liegt keine `*.test.ts`, `*.ssr.test.ts` oder `*.testutil.ts` mehr; alle liegen unter `tests/unit/` in der Struktur von `src/` bzw. `tests/unit/scripts/`.
- [x] Gleiche Anzahl Testdateien und Tests wie vor dem Umzug (Zahlen unter Comments), keine neu übersprungenen.
- [x] Jeder `vi.mock`-Pfad zeigt auf ein existierendes Modul (geprüft, Weg unter Comments).
- [x] Typprüfung und Lint decken die Tests weiter ab.
- [x] `npm run check` grün.
- [x] `npm run test:e2e` grün (die zweite Stufe liest Aufnahmen über Pfade).

## Comments

### Umsetzung (8. Dezember 2026)

Umgezogen mit `git mv`: 394 Dateien (391 `*.test.ts` einschließlich `*.ssr.test.ts` und der beiden `*.pty.test.ts`, 2 `*.testutil.ts`, dazu `scripts/scratch-migration/rewrite.test.ts` nach `tests/unit/scripts/scratch-migration/`). Fixtures bleiben neben ihrem Modul unter `src/` (`src/shared/fixtures/**`, `src/main/sessions/fixtures/**`, `src/main/adapters/*/fixtures/**` usw.). Unter `src/` und `scripts/` liegt kein `*.test.*` und kein `*.testutil.*` mehr.

**Zahlen:** vorher `npm run check`: Test Files 397 passed (397), Tests 4171 passed | 15 skipped (4186). Nachher: Test Files 397 passed (397), Tests 4171 passed | 15 skipped (4186). Dazu Datei für Datei verglichen (Zeilen `✓ |projekt| <datei> (n tests | m skipped)` aus beiden Läufen, alter Pfad auf den neuen abgebildet): gleich, auch das Projekt (node, dom, ssr) je Datei. `npm run test:pty` vorher und nachher: Test Files 2 passed, Tests 15 passed | 1 skipped (16).

**vi.mock-Pfade:** Ein Skript hat jeden relativen Modulpfad in den Tests umgeschrieben (`from`, `import '…'`, `import(…)`, `vi.mock`, `vi.doMock`, `vi.doUnmock`, `vi.importActual`, `import.meta.glob`): den alten Pfad gegen den alten Ordner auflösen, ein mitverschobenes Ziel auf seinen neuen Ort abbilden, relativ zum neuen Ordner schreiben. Ein zweites Skript hat danach jeden der 1250 relativen Pfade (davon 125 `vi.mock`/`vi.doMock`) am neuen Ort aufgelöst: Alle zeigen auf eine existierende Datei (beim Glob: treffen Dateien), und alle 1250 zeigen auf dasselbe Ziel wie vor dem Umzug. Von Hand angepasst: Pfade über `import.meta.dirname` (Fixtures in `win32`, `linux`, `darwin-runtime`, `da1`, `read-model`, `sdk-listing`, `claude-cli`, das Modul in `json-file.test.ts`, das Skript in `rewrite.test.ts`) und die Schlüssel der `import.meta.glob`-Ergebnisse (`shared/claude-cli.test.ts`, `fixture.testutil.ts`). `new-session.test.ts` nimmt `import.meta.dirname` nur als irgendeinen bestehenden Ordner und bleibt unverändert. Sonst keine Änderung an den Tests (Diff geprüft: nur Import-, Mock- und Pfadzeilen, dazu ein Pfad in einem Kommentar).

**Konfiguration:**
- `vitest.config.ts`: `node` nimmt `tests/**/*.test.ts` ohne `tests/unit/renderer/**`, `dom` nimmt `tests/unit/renderer/**/*.test.ts` ohne `*.ssr.test.ts`, `ssr` nimmt `tests/unit/renderer/**/*.ssr.test.ts`. Coverage bleibt über `src/**` und `scripts/**/*.mjs`. `vitest.pty.config.ts`: `tests/unit/main/**/*.pty.test.ts`.
- `tsconfig.node.json` nimmt `tests/unit/{main,preload,shared}/**`, `tsconfig.web.json` schließt `tests/unit/{main,preload,scripts}/**` aus (Renderer und shared bleiben dort; shared wird wie vorher in beiden geprüft). Nachgezählt mit `--listFilesOnly`: 391 der 392 Testdateien stehen in einem der beiden Programme (Ausnahme siehe unten).
- `eslint.config.js`: Die Elemente der Grenzen gibt es gespiegelt auch unter `tests/unit/` (`tests/unit/shared` ist für boundaries `shared` usw.), und die Blöcke, die vorher auch Tests unter `src/` trafen (boundaries, die Einschränkungen für Agent SDK, ClaudeData und das Plattform-Objekt, Browser-Globals der Oberfläche), nehmen über `mirrored()` die Spiegelordner mit. Mit Proben geprüft: `node:fs` in `tests/unit/shared/…test.ts`, chokidar in `tests/unit/main/workflow/watch.test.ts`, ein Import aus `src/main` in `tests/unit/renderer/…` und das Agent SDK in `tests/unit/main/…` werden weiter gemeldet; node-pty bleibt in Tests erlaubt. Testhilfen direkt unter `tests/unit/` gehören wie vorher zu keinem Element. `eslint-suppressions.json` unverändert, ESLint meldet nichts Neues.
- `tests/lint/grenzen.test.ts`: die beiden echten Testdateien (`win32.test.ts`, `watch.test.ts`) unter ihrem neuen Pfad; die ausgedachten `src/**/probe.test.ts` prüfen weiter die Ausnahme `**/*.test.ts` und bleiben.
- `.fallowrc.jsonc`: keine Änderung nötig (Duplikate ignorieren schon `tests/**`; fallow meldet vorher wie nachher 1 dead-code-Befund und 67 über der Schwelle).
- Doku: ADR 0010 und `docs/electron-testing.md` je ein Satz; Pfade in drei Kommentaren (`src/shared/vt-control.ts`, `tests/e2e/session-baum.e2e.mjs`, `listed-activity.test.ts`). `CLAUDE.md` beschreibt die Lage der Tests nicht und bleibt.

**Abweichung:** `tests/unit/scripts/scratch-migration/rewrite.test.ts` steht in keinem tsconfig. Das war vorher genauso (`scripts/` steht in keinem tsconfig); unter `tsconfig.node.json` scheitert es an TS7016 (`areas.mjs` ohne Typen). Lint deckt es ab.

**Offen:** `npm run test:e2e` nicht ausgeführt (läuft nach dem Merge beim Koordinator); das letzte Kriterium bleibt darum offen, das Ticket bleibt in seiner Spalte.

`npm run check` nach dem Umzug: grün (Exit 0).
- E2E (Koordination, 2026-12-08): `npm run test:e2e` auf `f06c92f` grün, fake 98, real 3, sprache 1, englisch 1.
