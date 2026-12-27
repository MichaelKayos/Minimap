---
stage: verify
---
# 31: Compiler-Schalter, Sperre für `.only`, Untergrenze für Coverage

**Früher:** `codebase-quality/68`

**What to build:** Drei kleine Leitplanken: weitere strenge Schalter in beiden tsconfig-Dateien, ein vergessenes `.only` lässt den Lauf scheitern, und die Coverage des übertragbaren Kerns kann nicht mehr sinken.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.2. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- `noImplicitOverride`, `noFallthroughCasesInSwitch` und `noPropertyAccessFromIndexSignature` in `tsconfig.node.json` und `tsconfig.web.json`. `process.env[...]` steht schon elfmal mit Klammern und nie mit Punkt.
- `forbidOnly: true` in `tests/e2e/playwright.config.mjs` und `tests/web/playwright.config.mjs`; `allowOnly: false` in `vitest.config.ts` und `vitest.pty.config.ts`. Vitest verbietet `.only` sonst nur mit gesetztem `CI`, und geprüft wird heute lokal.
- `tests/e2e/run.mjs:67` nimmt einen einzigen bestandenen Fall als Erfolg: je Stufe eine Mindestzahl.
- Coverage-Schwellen in `vitest.config.ts`: `src/shared/**` Anweisungen 85 und Zweige 80, `src/main/ports/**` Anweisungen 85. Stand am 8. Dezember: 87,5 / 86,0 und 87,5 / 90,0.
- `tests/unit/scripts/**` in eine tsconfig aufnehmen.

## Abnahmekriterien

- [x] `npm run typecheck` ist mit den drei Schaltern grün.
- [x] Ein `it.only` lässt `npm test` scheitern, ein `test.only` die E2E-Läufe (geprüft, danach entfernt).
- [x] Sinkt die Coverage von `src/shared` unter die Schwelle, scheitert `npm test` (geprüft mit einer vorübergehend höheren Schwelle).
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.2.
- 2026-12-09, umgesetzt. Geprüft unter Linux, Node 26 (`VITEST_MAX_WORKERS=1 npm run check` grün, `npm run quality:change -- --base feature/fundament` ohne neue Befunde). Windows, macOS und CI nicht geprüft.
- Die drei Schalter ließen 146 Zugriffe (TS4111) in 31 Dateien scheitern, alle auf Werte mit Indexsignatur (`Json`, `Record<string, unknown>`); sie stehen jetzt mit Klammern, ohne Unterdrückung. `noImplicitOverride` und `noFallthroughCasesInSwitch` fanden nichts.
- Probe `it.only` (`tests/unit/shared/session.test.ts`, mit `env -u CI`): Exit 1, `Error: [Vitest] Unexpected .only modifier`. Probe `test.only` in `tests/e2e/sprache/englisch.e2e.mjs` mit `node tests/e2e/run.mjs --stage=englisch`: Exit 1, Playwright bricht wegen `forbidOnly` ab. Beide Proben entfernt. Die Sperre in `tests/web/playwright.config.mjs` und `vitest.pty.config.ts` ist gesetzt, aber nicht eigens geprüft.
- Probe Coverage: `src/shared/**` vorübergehend auf 99/99, `npm test` scheitert mit `Coverage for statements (87.57%) does not meet "src/shared/**" threshold (99%)` und `branches (86.12%)` ... `(99%)`; danach zurück auf 85/80. Die Schwelle `src/main/ports/**` (Anweisungen 85) ist gesetzt, aber nicht eigens geprobt.
- Abweichung vom Entwurf: `tests/unit/scripts/**` gibt es nicht mehr (die Skripttests liegen als `tests/lint/*.test.ts`, die `tsconfig.node.json` schon einschließt). Der Punkt entfällt; die tote Ausnahme `tests/unit/scripts/**` in `exclude` von `tsconfig.web.json` blieb stehen.
- Mindestzahlen je Stufe in `tests/e2e/run.mjs`: fake 80, real 2, sprache 1, englisch 1 (gezählt: etwa 100, 4, 1, 1 Fälle im Quelltext; einige nur unter Windows). Nicht gemessen mit einem vollen E2E-Lauf; die Zahlen sind aus dem Quelltext geschätzt und bewusst niedrig. Mit `MINIMAP_E2E_GREP` gilt als Minimum 1, damit gezielte Wiederholungen weiter gehen.
- 2026-12-09, Review: alle Kriterien halten. `npm run typecheck` grün; Stichprobe der 146 Klammerzugriffe (`--word-diff`) zeigt reine Syntax, ohne `@ts-ignore`, `as any`, `eslint-disable` oder neue Unterdrückungen. Proben selbst wiederholt und entfernt: `it.only` in `tests/unit/shared/session.test.ts` (ohne `CI`) und in der PTY-Suite (`-c vitest.pty.config.ts`) scheitern je mit `Unexpected .only modifier`; `test.only` in `tests/e2e/sprache/englisch.e2e.mjs` bricht mit `forbidOnly` ab, `run.mjs` meldet „0 Fälle bestanden, mindestens 1 erwartet“. Coverage-Lauf nur mit `tests/unit/shared/canvas` scheitert an beiden Schwellen (`src/shared/**` und `src/main/ports/**`), die Schwellen greifen also. Abstand der Schwellen zum Ist (87,6/86,1 und 87,5) ist sinnvoll; bei `src/main/ports` (fast nur Typen) kann schon eine ungetestete Anweisung die Grenze reißen, das ist gewollt. `npm run check` war im Wellenlauf auf `feature/fundament` (14b702b) grün; E2E-Mindestzahlen dort erreicht (real 3, sprache 1, englisch 1; fake 99, der eine Fehlschlag ist `dateien/26`, nicht dieses Ticket).
