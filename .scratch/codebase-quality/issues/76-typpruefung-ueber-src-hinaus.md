# 76: Typprüfung über `src` hinaus; gemeinsame tsconfig-Basis

**What to build:** Typbasierte Regeln auch für Tests, eine gemeinsame `tsconfig.base.json` mit strengeren Schaltern, Typprüfung für Skripte und E2E.

**Type:** task

**Blocked by:** 71

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 0.6. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Review 7 und 8.1. **Was:** Die typbasierten Regeln (`no-floating-promises`, `no-misused-promises`, `switch-exhaustiveness-check`) gelten auch für `tests/**/*.ts`. Eine `tsconfig.base.json` hält die gemeinsamen Schalter; dazu `isolatedModules`, `verbatimModuleSyntax`, `erasableSyntaxOnly`. `scripts/**/*.mjs` und `tests/web/*.mjs` bekommen ein Projekt mit `checkJs`. Die E2E-Spezifikationen laufen `strict`.

## Abnahmekriterien

- [ ] Befunde in Tests sind behoben; was bleibt, steht mit Zahl im Ticket und als Unterdrückung unter dem Deckel aus 0.3.
- [ ] `npm run typecheck` umfasst vier Projekte; ein absichtlicher Typfehler in einem Skript und in einer E2E-Datei lässt ihn scheitern (Probe im Ticket).
- [ ] Die drei Schalter sind in der Basis gesetzt.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.
