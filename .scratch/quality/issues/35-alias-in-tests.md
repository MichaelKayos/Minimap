---
stage: verify
---
# 35: Ein Alias für `src` in Tests

**Früher:** `codebase-quality/81`

**What to build:** Ein Alias für src in Tests.

**Type:** task

**Blocked by:** [dateien/31](../../dateien/issues/31-update-lehnt-schreibgeschuetzt-ab.md), [architecture/99](../../architecture/issues/99-besitz-primitiv-und-window-part.md), [sessions/49](../../sessions/issues/49-sessionliste-ueber-follow.md), [architecture/97](../../architecture/issues/97-terminals-teilen-follow-workflow-write-queue.md), [sessions/50](../../sessions/issues/50-busy-als-ergebnis.md), [architecture/110](../../architecture/issues/110-sperrliste-alte-ergebnisformen.md), [36](36-eslint-config-aus-tabelle.md), [architecture/109](../../architecture/issues/109-ordnerregel-der-oberflaeche.md)

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 3.9, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.11 (der Teil, der fast jede Datei berührt). **Was:** Ein Alias für `src` in Tests (Vitest und `tsconfig` der Tests), statt bis zu sechs `../`. Eine Regel verbietet neue Importe mit vier oder mehr `../` unter `tests/`. Mechanisch, ein Commit.

## Abnahmekriterien

- [x] Kein Import in `tests/` mit vier oder mehr `../`; eine Probe mit einem neuen scheitert an der Regel.
- [x] Die Zahl der Testdateien und Tests ist vorher und nachher gleich (im Ticket).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, umgesetzt (nicht abgehakt, Prüfspalte folgt):
  - Änderung: Aliase `@src`, `@tests` und `@fixtures` in `tsconfig.base.json` (`paths`, gilt für alle Test-tsconfigs) und in `vitest.config.ts` (jedes Projekt, `resolve.alias`) und `vitest.pty.config.ts`. 1476 Importe in 466 Testdateien umgestellt (`from`, `import()`, `vi.mock`, `vi.doMock`, `importActual`); `vi.mock('@src/…')` zeigt auf dasselbe Modul, alle Mock-Tests laufen. Pfadstrings (`import.meta.dirname`, `new URL`, `import.meta.glob`, Beispiele in `tests/lint/fake-api-ohne-mock.test.ts`) bleiben unverändert: Sie sind keine Importe.
  - Regel: `deepRelative` in `eslint.config.js` (`no-restricted-imports` mit `regex: '^(\.\./){4}'`, Zeile in `allowedModules`-Tabelle mit neuem Wert `tests: 'only'`, dazu ein Block für Testhilfen und `tests/lint`). Probe mit vier `../` in `tests/unit/shared/` und `tests/support/` scheiterte an der Regel, Proben entfernt.
  - Zahlen vorher (Abzweig) und nachher gleich: node 221 Dateien, 2679 Tests (18 übersprungen); dom 233 und 2517; ssr 31 und 164; lint 19 und 250; pty (vitest.pty.config.ts) 2 Dateien, 28 Tests (1 übersprungen) nachher.
  - Geprüft: `npm run typecheck`, `npm run lint` (sauber), `npm run format:check`, alle vier Testprojekte einzeln, `tests/lint/richtungen.test.ts`, `npm run quality:change -- --base feature/fundament` (keine neuen Funde; eine Probe `@src/main/app/compose` aus `tests/unit/shared` meldete die Grenzverletzung test-shared nach app, fallow ordnet den Alias also richtig zu). Nicht geprüft: `npm run check`, E2E, Build.
  - Abweichungen vom Plan: (1) Neben `@src` gibt es `@tests` und `@fixtures`, denn rund 180 Importe mit vier oder mehr `../` zeigten auf Testhilfen (`mount`, `builders`, `fakes/…`, `support/…`) und `fixtures/`; ohne sie ließe sich das Kriterium nicht erfüllen. (2) `eslint.config.js` hat jetzt 459 statt 448 Zeilen und liegt damit über dem Ziel von 450.
  - Kriterium 1: Regel und Probe wie oben, `grep` findet unter `tests/` keinen Import mit vier oder mehr `../`. Kriterium 2: Zahlen oben.
- 2026-12-10, Nach Review Welle 3: `deepRelative` steht jetzt in `allowedModules` (nicht mehr in `allowedCalls`); der handgeschriebene Block für Testhilfen entsteht aus den Zeilen mit `tests: 'only'` (`testPatterns`) und gilt für `tests/**/*.{ts,mjs,cjs}`. Heute ohne Treffer (`grep -rlE "(\.\./){4}"` über `.mjs`/`.cjs`/`.js` unter `tests/` leer), darum ausgedehnt; für E2E-Fälle (`*.e2e.mjs`) steht die Zeile neben der Sperre des Geschirrs im selben Block, damit keiner den anderen ersetzt. Die Meldung nennt die Aliase, die unter Node/Playwright nicht gelten; dort hilft nur ein kürzerer Weg. Neue Zeile `testAliases`: `@src/`, `@tests/`, `@fixtures/` im Quelltext `src/**` verboten (auch als `import()`), denn electron-vite kennt sie nicht. Lint-Test `tests/lint/aliase-der-tests.test.ts` (vier `../` in Spiegel, Testhilfe, `*.test.ts` am Ort, tests/lint und E2E scheitern; Alias in main, shared, Oberfläche, Komponente, preload scheitert).
- 2026-12-10, Nach Review Welle 3: Die Alias-Tabelle steht nur noch in `vitest.config.ts` (`export const resolveAlias`); `vitest.pty.config.ts` importiert sie. `npm run test:pty`: 2 Dateien, 28 Tests grün, 1 übersprungen (wie vorher).
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Alle Kriterien erfüllt, in die Prüfspalte.
