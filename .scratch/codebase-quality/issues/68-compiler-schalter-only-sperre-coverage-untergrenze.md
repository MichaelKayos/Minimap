# 68: Compiler-Schalter, Sperre für `.only`, Untergrenze für Coverage

**What to build:** Drei kleine Leitplanken: weitere strenge Schalter in beiden tsconfig-Dateien, ein vergessenes `.only` lässt den Lauf scheitern, und die Coverage des übertragbaren Kerns kann nicht mehr sinken.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.2. Plan: [Fundament](../../technik/specs/fundament.md), Welle 1.

## Entwurf

- `noImplicitOverride`, `noFallthroughCasesInSwitch` und `noPropertyAccessFromIndexSignature` in `tsconfig.node.json` und `tsconfig.web.json`. `process.env[...]` steht schon elfmal mit Klammern und nie mit Punkt.
- `forbidOnly: true` in `tests/e2e/playwright.config.mjs` und `tests/web/playwright.config.mjs`; `allowOnly: false` in `vitest.config.ts` und `vitest.pty.config.ts`. Vitest verbietet `.only` sonst nur mit gesetztem `CI`, und geprüft wird heute lokal.
- `tests/e2e/run.mjs:67` nimmt einen einzigen bestandenen Fall als Erfolg: je Stufe eine Mindestzahl.
- Coverage-Schwellen in `vitest.config.ts`: `src/shared/**` Anweisungen 85 und Zweige 80, `src/main/ports/**` Anweisungen 85. Stand am 8. Dezember: 87,5 / 86,0 und 87,5 / 90,0.
- `tests/unit/scripts/**` in eine tsconfig aufnehmen.

## Abnahmekriterien

- [ ] `npm run typecheck` ist mit den drei Schaltern grün.
- [ ] Ein `it.only` lässt `npm test` scheitern, ein `test.only` die E2E-Läufe (geprüft, danach entfernt).
- [ ] Sinkt die Coverage von `src/shared` unter die Schwelle, scheitert `npm test` (geprüft mit einer vorübergehend höheren Schwelle).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.2.
