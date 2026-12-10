# 81: Ein Alias für `src` in Tests

**What to build:** Ein Alias für src in Tests.

**Type:** task

**Blocked by:** [dateien/31](../../dateien/issues/31-update-lehnt-schreibgeschuetzt-ab.md), [technik/174](../../technik/issues/174-besitz-primitiv-und-window-part.md), [sessions/49](../../sessions/issues/49-sessionliste-ueber-follow.md), [technik/175](../../technik/issues/175-terminals-teilen-follow-workflow-write-queue.md), [sessions/50](../../sessions/issues/50-busy-als-ergebnis.md), [codebase-quality/78](78-sperrliste-alte-ergebnisformen.md), [codebase-quality/79](79-eslint-config-aus-tabelle.md), [codebase-quality/80](80-ordnerregel-der-oberflaeche.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.9, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 3.11 (der Teil, der fast jede Datei berührt). **Was:** Ein Alias für `src` in Tests (Vitest und `tsconfig` der Tests), statt bis zu sechs `../`. Eine Regel verbietet neue Importe mit vier oder mehr `../` unter `tests/`. Mechanisch, ein Commit.

## Abnahmekriterien

- [ ] Kein Import in `tests/` mit vier oder mehr `../`; eine Probe mit einem neuen scheitert an der Regel.
- [ ] Die Zahl der Testdateien und Tests ist vorher und nachher gleich (im Ticket).

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3.
- 2026-12-10, umgesetzt (nicht abgehakt, Prüfspalte folgt):
  - Änderung: Aliase `@src`, `@tests` und `@fixtures` in `tsconfig.base.json` (`paths`, gilt für alle Test-tsconfigs) und in `vitest.config.ts` (jedes Projekt, `resolve.alias`) und `vitest.pty.config.ts`. 1476 Importe in 466 Testdateien umgestellt (`from`, `import()`, `vi.mock`, `vi.doMock`, `importActual`); `vi.mock('@src/…')` zeigt auf dasselbe Modul, alle Mock-Tests laufen. Pfadstrings (`import.meta.dirname`, `new URL`, `import.meta.glob`, Beispiele in `tests/lint/fake-api-ohne-mock.test.ts`) bleiben unverändert: Sie sind keine Importe.
  - Regel: `deepRelative` in `eslint.config.js` (`no-restricted-imports` mit `regex: '^(\.\./){4}'`, Zeile in `allowedModules`-Tabelle mit neuem Wert `tests: 'only'`, dazu ein Block für Testhilfen und `tests/lint`). Probe mit vier `../` in `tests/unit/shared/` und `tests/support/` scheiterte an der Regel, Proben entfernt.
  - Zahlen vorher (Abzweig) und nachher gleich: node 221 Dateien, 2679 Tests (18 übersprungen); dom 233 und 2517; ssr 31 und 164; lint 19 und 250; pty (vitest.pty.config.ts) 2 Dateien, 28 Tests (1 übersprungen) nachher.
  - Geprüft: `npm run typecheck`, `npm run lint` (sauber), `npm run format:check`, alle vier Testprojekte einzeln, `tests/lint/richtungen.test.ts`, `npm run quality:change -- --base feature/fundament` (keine neuen Funde; eine Probe `@src/main/app/compose` aus `tests/unit/shared` meldete die Grenzverletzung test-shared nach app, fallow ordnet den Alias also richtig zu). Nicht geprüft: `npm run check`, E2E, Build.
  - Abweichungen vom Plan: (1) Neben `@src` gibt es `@tests` und `@fixtures`, denn rund 180 Importe mit vier oder mehr `../` zeigten auf Testhilfen (`mount`, `builders`, `fakes/…`, `support/…`) und `fixtures/`; ohne sie ließe sich das Kriterium nicht erfüllen. (2) `eslint.config.js` hat jetzt 459 statt 448 Zeilen und liegt damit über dem Ziel von 450.
  - Kriterium 1: Regel und Probe wie oben, `grep` findet unter `tests/` keinen Import mit vier oder mehr `../`. Kriterium 2: Zahlen oben.
